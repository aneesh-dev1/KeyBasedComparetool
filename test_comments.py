"""Adding, updating and deleting analysis comments."""
import json
import tempfile
import threading
import unittest
from urllib.error import HTTPError

from server import make_server
import test_project_rounds
from test_team_server import Client


class CommentTests(unittest.TestCase):
    upload, start = test_project_rounds.ServerRoundTests.upload, test_project_rounds.ServerRoundTests.start

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.server = make_server(self.temporary.name, 0, public_url='http://compare.internal', max_sort_mb=64)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.client = Client(self.server)

    def tearDown(self):
        self.server.shutdown(); self.thread.join(); self.server.server_close(); self.server.app.pool.shutdown(); self.temporary.cleanup()

    def test_add_update_delete(self):
        job = self.start(self.upload(('status',)))
        path = f"/api/jobs/{job['id']}/annotations"
        self.client.request(path, dict(column='status', status='Needs investigation', comment='First look'))
        self.client.request(path, dict(column='status', key=['1'], status='Expected', comment='Legacy code'))
        # Saving the same column and key again updates it in place.
        notes = self.client.request(path, dict(column='status', status='Resolved', comment='Fixed upstream'))['notes']
        self.assertEqual(sorted((n['key'] is None, n['status'], n['comment']) for n in notes),
                         [(False, 'Expected', 'Legacy code'), (True, 'Resolved', 'Fixed upstream')])
        notes = self.client.request(path, dict(column='status', key=['1']), 'DELETE')['notes']
        self.assertEqual([(n['column'], n['key']) for n in notes], [('status', None)])
        self.assertEqual(self.client.request(path)['notes'], notes)
        with self.assertRaises(HTTPError) as caught:
            self.client.request(path, dict(column='status', key=['1']), 'DELETE')
        self.assertIn('no longer exists', json.loads(caught.exception.read())['error'])


if __name__ == '__main__':
    unittest.main()
