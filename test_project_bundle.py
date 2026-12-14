"""Exporting a project as data and importing it again, with its template."""
import io
import json
import tempfile
import threading
import unittest
import zipfile
from urllib.error import HTTPError

from server import make_server
import test_project_rounds
from test_team_server import Client


class ProjectBundleTests(unittest.TestCase):
    upload, start = test_project_rounds.ServerRoundTests.upload, test_project_rounds.ServerRoundTests.start

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.server = make_server(self.temporary.name, 0, public_url='http://compare.internal', max_sort_mb=64)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.client = Client(self.server)

    def tearDown(self):
        self.server.shutdown(); self.thread.join(); self.server.server_close(); self.server.app.pool.shutdown(); self.temporary.cleanup()

    def error(self, path, body, method=None):
        with self.assertRaises(HTTPError) as caught:
            self.client.request(path, body, method, {'Content-Type': 'application/zip'} if isinstance(body, bytes) else None)
        return caught.exception.code, json.loads(caught.exception.read())

    def project(self):
        project = self.client.request('/api/projects', {'name': 'Ledger rounds', 'description': 'Card ledger migration'})['id']
        first = self.start(self.upload(('status',)), project_id=project, sample=dict(size=8, mode='random', seed=5))
        second = self.start(self.upload(()), project_id=project)
        self.client.request('/api/projects/records', dict(comparison_id=first['id'], project_id=project, status='Approved', note='Checked', reviewer='Ravi'))
        self.client.request(f'/api/projects/{project}/signoff', dict(reviewer='Asha', note='All keys match'))
        saved = self.client.request(f'/api/projects/{project}/template', dict(name='Ledger settings'))
        self.assertEqual(saved['profile']['name'], 'Ledger settings')
        return project, first, second

    def test_export_and_import(self):
        project, first, second = self.project()
        bundle = self.client.request(f'/api/projects/{project}/export')
        with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
            names = archive.namelist()
            manifest = json.loads(archive.read('manifest.json'))
        # Data only: every round's result files, no HTML.
        self.assertIn('rounds/1/report/differences.csv', names)
        self.assertIn('rounds/1/report/sample_keys.json', names)
        self.assertFalse([name for name in names if name.endswith('.html')])
        self.assertEqual((len(manifest['rounds']), manifest['template']['name'], manifest['signoffs'][0]['round']), (2, 'Ledger settings', 2))
        self.assertEqual(manifest['rounds'][0]['audit_status'], 'Approved')

        preview = self.client.request('/api/projects/import', bundle, 'POST', {'Content-Type': 'application/zip'})
        self.assertEqual((preview['name'], preview['rounds'], preview['signoffs'], preview['template'], preview['exists']),
                         ('Ledger rounds', 2, 1, 'Ledger settings', True))
        # The same name is refused with a notice, so the user can choose another.
        code, body = self.error('/api/projects/import/' + preview['upload_id'], {'name': 'ledger rounds'})
        self.assertEqual(code, 409); self.assertTrue(body['exists']); self.assertIn('already exists', body['error'])
        copy = self.client.request('/api/projects/import/' + preview['upload_id'], {'name': 'Ledger rounds (copy)'})['id']

        original, imported = (self.client.request('/api/projects/' + identity) for identity in (project, copy))
        shape = lambda detail: [(r['n'], r['keys_checked'], r['how'], r['mismatching'], r['clean']) for r in detail['progress']['rounds']]
        self.assertEqual(shape(imported), shape(original))
        self.assertEqual((imported['progress']['status'], imported['template']['name'], imported['project']['description']),
                         ('signed_off', 'Ledger settings', 'Card ledger migration'))
        self.assertEqual(imported['progress']['signoff']['reviewer'], 'Asha')
        rounds = sorted(imported['records'], key=lambda record: record['created'])
        self.assertEqual((rounds[0]['audit_status'], rounds[0]['reviewer'], rounds[0]['created']), ('Approved', 'Ravi', first['created']))
        messages = [event['message'] for event in imported['events']]
        self.assertIn('Project signed off at 100% match · Asha', messages)
        self.assertTrue(messages[0].startswith('Imported from an export of “Ledger rounds”'))
        # Reports are rebuilt from the data with this app's templates.
        job = self.client.request('/api/jobs/' + rounds[0]['id'])
        self.assertEqual(job['exports']['html']['state'], 'complete')
        self.assertEqual(job['summary']['changed_cells_by_column'], first['summary']['changed_cells_by_column'])
        report = self.client.request(f'/api/projects/{copy}/signoff/report').decode()
        self.assertEqual(report.count('class="round-chip"'), 2)
        # The template is reused, not copied.
        self.assertEqual([p['name'] for p in self.client.request('/api/profiles')['profiles']], ['Ledger settings'])

    def test_restore_after_deleting_everything(self):
        """Export, delete the comparisons, the template and the project, then bring it all back from the file."""
        project, first, second = self.project()
        before = self.client.request('/api/projects/' + project)
        template = before['template']['id']
        bundle = self.client.request(f'/api/projects/{project}/export')
        for job in (first, second):
            self.client.request('/api/jobs/' + job['id'], None, 'DELETE')
        self.client.request('/api/profiles', {'id': template}, 'DELETE')
        self.assertEqual(self.client.request('/api/projects/' + project, {}, 'DELETE')['deleted'], True)
        self.assertNotIn('Ledger rounds', [item['name'] for item in self.client.request('/api/projects')['projects']])

        preview = self.client.request('/api/projects/import', bundle, 'POST', {'Content-Type': 'application/zip'})
        self.assertFalse(preview['exists'])
        restored = self.client.request('/api/projects/import/' + preview['upload_id'], {'name': 'Ledger rounds'})['id']
        after = self.client.request('/api/projects/' + restored)
        shape = lambda detail: [(r['n'], r['keys_checked'], r['how'], r['mismatching'], r['clean'], r['created']) for r in detail['progress']['rounds']]
        self.assertEqual(shape(after), shape(before))
        self.assertEqual((after['progress']['status'], after['template']['name']), ('signed_off', 'Ledger settings'))
        self.assertEqual(self.client.request('/api/profiles')['profiles'][0]['name'], 'Ledger settings')
        round_one = min(after['records'], key=lambda record: record['created'])
        self.assertEqual(round_one['audit_status'], 'Approved')
        self.assertEqual(self.client.request(f'/api/projects/{restored}/signoff/report').decode().count('class="round-chip"'), 2)
        # Cell differences came back: the round's differences file matches, and Recompare works from it alone.
        job = self.client.request('/api/jobs/' + round_one['id'])
        self.assertEqual(job['summary']['changed_cells_by_column'], first['summary']['changed_cells_by_column'])
        failing = next(name for name, count in job['summary']['changed_cells_by_column'].items() if count)
        change = dict(ignore_columns=[failing])
        plan = self.client.request(f"/api/jobs/{round_one['id']}/review-plan", change)
        self.assertEqual(plan['mode'], 'review')
        copy = self.client.request(f"/api/jobs/{round_one['id']}/review-copy", dict(change, execution_mode='review'))
        self.client.request(f"/api/jobs/{copy['id']}/start", dict(keys=['id'], execution_mode='review', memory_mb=64, sort_workers=1, **change))
        rerun = self.client.wait('/api/jobs/' + copy['id'], lambda job: job['state'] in ('complete', 'error'))
        self.assertEqual(rerun['state'], 'complete', rerun.get('error'))
        self.assertEqual(rerun['summary']['changed_cells_by_column'].get(failing, 0), 0)
        # Changing the key columns needs the original files, which an export doesn't carry.
        self.assertEqual(self.client.request(f"/api/jobs/{round_one['id']}/review-plan", dict(keys=['status']))['mode'], 'full')

    def test_delete_project(self):
        project, first, second = self.project()
        root = self.server.app.root
        self.assertTrue((root / 'project-reports' / project).exists())
        result = self.client.request('/api/projects/' + project, {'comparisons': True}, 'DELETE')
        self.assertEqual(result, dict(deleted=True, comparisons=2))
        for job in (first, second):
            self.assertFalse((root / job['id']).exists())
        self.assertFalse((root / 'project-reports' / project).exists())
        self.assertEqual(self.client.request('/api/projects')['projects'], [])
        code, body = self.error('/api/projects/' + project, {}, 'DELETE')
        self.assertIn('not found', body['error'])
        # Keeping the comparisons leaves them in history, outside any project.
        kept = self.client.request('/api/projects', {'name': 'Kept'})['id']
        job = self.start(self.upload(()), project_id=kept)
        self.assertEqual(self.client.request('/api/projects/' + kept, {'comparisons': False}, 'DELETE')['comparisons'], 0)
        self.assertTrue((root / job['id'] / 'job.json').exists())
        record = self.client.request('/api/projects/records?id=' + job['id'])['records'][0]
        self.assertIsNone(record['project_id'])

    def test_delete_refuses_while_a_round_runs(self):
        project = self.client.request('/api/projects', {'name': 'Busy'})['id']
        job = self.start(self.upload(()), project_id=project)
        self.server.app.patch(job['id'], state='running')
        code, body = self.error('/api/projects/' + project, {}, 'DELETE')
        self.assertIn('still running', body['error'])
        self.assertTrue((self.server.app.root / job['id']).exists())

    def test_latest_round_comments(self):
        project = self.client.request('/api/projects', {'name': 'Commented'})['id']
        self.assertIsNone(self.client.request('/api/projects/' + project)['latest_notes'])
        job = self.start(self.upload(('status',)), project_id=project)
        path = '/api/jobs/' + job['id'] + '/annotations'
        self.client.request(path, dict(column='status', status='Expected', comment='Source renamed the codes'))
        self.client.request(path, dict(column='status', key=['1'], status='Needs investigation', comment='Check this one'))
        self.client.request(path, dict(column='status', key=['2'], status='Resolved', comment=''))
        notes = self.client.request('/api/projects/' + project)['latest_notes']
        self.assertEqual(notes['columns']['status']['note']['comment'], 'Source renamed the codes')
        self.assertEqual((notes['columns']['status']['note']['status'], notes['columns']['status']['cells'], notes['keys']), ('Expected', 2, 0))

    def test_export_after_a_comparison_was_deleted(self):
        project = self.client.request('/api/projects', {'name': 'Partly deleted'})['id']
        first = self.start(self.upload(('status',)), project_id=project)
        self.start(self.upload(()), project_id=project)
        self.client.request('/api/jobs/' + first['id'], None, 'DELETE')
        before = self.client.request('/api/projects/' + project)
        bundle = self.client.request(f'/api/projects/{project}/export')
        with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
            manifest = json.loads(archive.read('manifest.json'))
            self.assertNotIn('rounds/1/job.json', archive.namelist())
        self.assertEqual(manifest['rounds'][0]['summary']['changed_cells'], first['summary']['changed_cells'])
        copy = self.client.request('/api/projects/import/' + self.client.request('/api/projects/import', bundle, 'POST', {'Content-Type': 'application/zip'})['upload_id'], {'name': 'Partly deleted copy'})['id']
        after = self.client.request('/api/projects/' + copy)
        shape = lambda detail: [(r['n'], r['keys_checked'], r['mismatching'], r['clean'], r['created']) for r in detail['progress']['rounds']]
        self.assertEqual(shape(after), shape(before))
        self.assertFalse(min(after['records'], key=lambda record: record['created'])['source_available'])

    def test_damaged_import_leaves_nothing_behind(self):
        project = self.client.request('/api/projects', {'name': 'Templated'})['id']
        self.start(self.upload(()), project_id=project)
        self.client.request(f'/api/projects/{project}/template', {'name': 'Kept settings'})
        bundle = self.client.request(f'/api/projects/{project}/export')
        self.client.request('/api/profiles', {'id': self.client.request('/api/projects/' + project)['template']['id']}, 'DELETE')
        folders = sorted(path.name for path in self.server.app.root.iterdir())
        source, damaged = zipfile.ZipFile(io.BytesIO(bundle)), io.BytesIO()
        with zipfile.ZipFile(damaged, 'w') as archive:
            for name in source.namelist():
                data = source.read(name)
                if name == 'rounds/1/job.json':
                    job = json.loads(data); job.pop('files'); data = json.dumps(job)
                archive.writestr(name, data)
        code, body = self.error('/api/projects/import', damaged.getvalue(), 'POST')
        self.assertIn('Round 1 in the export is damaged', body['error'])
        # Even if a round fails while being written, the import is undone completely.
        from unittest.mock import patch
        upload = self.client.request('/api/projects/import', bundle, 'POST', {'Content-Type': 'application/zip'})['upload_id']
        with patch.object(type(self.server.app), 'save', side_effect=OSError('disk full')):
            code, body = self.error('/api/projects/import/' + upload, {'name': 'Fails'})
        self.assertEqual(body['error'], 'disk full')
        self.assertEqual(sorted(path.name for path in self.server.app.root.iterdir() if path.name != 'project-imports'), [n for n in folders if n != 'project-imports'])
        self.assertEqual(self.client.request('/api/profiles')['profiles'], [])
        (self.server.app.root / 'projects.indexed').unlink(missing_ok=True)
        self.assertEqual([item['name'] for item in self.client.request('/api/projects')['projects']], ['Templated'])

    def test_project_report_before_and_after_sign_off(self):
        project = self.client.request('/api/projects', {'name': 'Reported'})['id']
        code, body = self.error('/api/projects/' + project + '/report', None)
        self.assertIn('Run round 1 first', body['error'])
        first = self.start(self.upload(('status',)), project_id=project)
        self.client.request('/api/jobs/' + first['id'] + '/annotations', dict(column='status', status='Expected', comment='Codes renamed upstream'))
        report = self.client.request('/api/projects/' + project + '/report').decode()
        # While fixing: a progress report with what's left, the latest round's comments and its round report.
        self.assertIn('Project progress report', report)
        self.assertIn('class="state is-fixing">Fixing<', report)
        self.assertIn('What’s left to fix (1)', report)
        self.assertIn('Codes renamed upstream', report)
        self.assertEqual(report.count('class="round-chip"'), 1)
        self.assertIn('<em>Latest</em>', report)
        self.assertNotIn('Signed off by', report)
        # Signed off: the same link returns the sign-off report.
        self.start(self.upload(()), project_id=project)
        self.client.request(f'/api/projects/{project}/signoff', dict(reviewer='Asha'))
        report = self.client.request('/api/projects/' + project + '/report').decode()
        self.assertIn('Project sign-off report', report)
        self.assertEqual(report.count('class="round-chip"'), 2)

    def test_refuses_files_that_are_not_exports(self):
        code, body = self.error('/api/projects/import', b'not a zip', 'POST')
        self.assertIn('isn’t a project export', body['error'])
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, 'w') as archive:
            archive.writestr('manifest.json', json.dumps(dict(format='datacompare-project', version=1, project=dict(name='x'), rounds=[])))
            archive.writestr('rounds/1/report/../../../escape.txt', 'x')
        code, body = self.error('/api/projects/import', stream.getvalue(), 'POST')
        self.assertIn('unexpected file', body['error'])

    def test_new_project_from_a_template(self):
        project, _, _ = self.project()
        template = self.client.request('/api/projects/' + project)['template']
        fresh = self.client.request('/api/projects', {'name': 'Next ledger', 'profile_id': template['id']})['id']
        self.assertEqual(self.client.request('/api/projects/' + fresh)['template']['name'], 'Ledger settings')
        code, body = self.error('/api/projects', {'name': 'Bad', 'profile_id': 'f' * 32})
        self.assertIn('no longer exists', body['error'])


if __name__ == '__main__':
    unittest.main()
