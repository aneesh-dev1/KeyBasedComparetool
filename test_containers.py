import io
import json
import zipfile
from urllib.error import HTTPError
from test_workflow import WorkflowAPITests

class ContainerTests(WorkflowAPITests):
    def test_container_snapshot_union_and_exports(self):
        a=self.request('/api/key-containers',dict(name='NO_HIT_KEYS',reason='No hit <source>',values='001, 002',key_width=1))['containers'][-1]
        b=self.request('/api/key-containers',dict(name='DUPLICATE_KEYS',reason='Duplicate',values='002, 999',key_width=1))['containers'][-1]
        self.assertIn(a,self.request('/api/key-containers')['containers'])
        with self.assertRaises(HTTPError):self.request('/api/key-containers',dict(name='no_hit_keys',reason='x',values='1'))
        path=self.upload(b'id,Ignored key containers\n001,a\n002,b\n003,c\n',b'id,Ignored key containers\n001,x\n002,y\n003,z\n')
        self.request(path+'/start',dict(keys=['id'],ignore_container_ids=[a['id'],b['id']]))
        result=self.wait(path,lambda j:j['state'] in ('complete','error'))
        self.assertEqual(result['state'],'complete',result)
        s=result['summary'];self.assertEqual(s['ignored_keys_count'],3);self.assertEqual(s['left_excluded_rows'],2);self.assertEqual(s['changed_cells'],1)
        self.assertEqual(s['ignore_key_containers'][0]['reason'],'No hit <source>')
        for kind in ('excel','html'):
            self.request(path+'/export/'+kind,{})
            self.wait(path,lambda j:j['exports'][kind]['state'] in ('complete','error'))
        with zipfile.ZipFile(io.BytesIO(self.request(path+'/download/mismatches.xlsx'))) as z:
            wb=z.read('xl/workbook.xml').decode();self.assertIn('name="Ignored key containers"',wb);self.assertIn('name="Ignored key containers (2)"',wb)
            audit=z.read('xl/worksheets/sheet3.xml').decode();self.assertIn('NO_HIT_KEYS',audit);self.assertIn('001',audit);self.assertIn('No hit &lt;source&gt;',audit)
        page=self.request(path+'/download/comparison-report.html').decode()
        self.assertIn('No hit &lt;source&gt;',page);self.assertIn('<span class="chip key"><span>001</span></span>',page)
    def test_composite_container_width(self):
        item=self.request('/api/key-containers',dict(name='COMPOSITE',reason='Composite exclusion',values='[["001","A"]]',key_width=2))['containers'][-1]
        path=self.upload(b'id,part,v\n001,A,x\n001,B,x\n',b'id,part,v\n001,A,y\n001,B,y\n')
        with self.assertRaises(HTTPError):self.request(path+'/start',dict(keys=['id'],ignore_container_ids=[item['id']]))
        self.request(path+'/start',dict(keys=['id','part'],ignore_container_ids=[item['id']]))
        result=self.wait(path,lambda j:j['state'] in ('complete','error'))
        self.assertEqual(result['summary']['changed_cells'],1)

    def test_edit_needs_a_reason_and_keeps_history(self):
        url='/api/key-containers'
        item=self.request(url,dict(name='CLOSED',reason='Closed accounts',values='001,002'))['containers'][-1]
        self.request(url,dict(name='OTHER',reason='x',values='9'))
        path=self.upload(b'id,v\n001,a\n002,b\n003,c\n',b'id,v\n001,x\n002,y\n003,z\n')
        self.request(path+'/start',dict(keys=['id'],ignore_container_ids=[item['id']]))
        ran=self.wait(path,lambda j:j['state'] in ('complete','error'))
        edit=dict(id=item['id'],name='CLOSED',reason='Closed accounts',values='002, 003',revision=1)
        for bad in (edit,dict(edit,change_reason=' '),dict(edit,change_reason='x',name='other'),dict(edit,change_reason='x',revision=0),
                    dict(edit,change_reason='x',values='002,001'),dict(edit,change_reason='x',id='missing')):
            with self.assertRaises(HTTPError):self.request(url,bad)
        saved=next(c for c in self.request(url,dict(edit,change_reason='001 reopened'))['containers'] if c['id']==item['id'])
        self.assertEqual(saved['values'],'002, 003')
        self.assertEqual([h['action'] for h in saved['history']],['created','edited'])
        self.assertEqual(saved['history'][1]['note'],'001 reopened')
        self.assertEqual(saved['history'][1]['keys'],dict(added=['003'],removed=['001'],added_count=1,removed_count=1))
        # The finished comparison keeps the keys it ran with, and its copy carries no history.
        kept=self.request(path)['ignore_key_containers'][0]
        self.assertEqual(kept['values'],'001,002');self.assertNotIn('history',kept)
        self.assertEqual(ran['summary']['ignored_keys_count'],2)

    def test_editing_a_container_counts_as_a_settings_change(self):
        from run_diff import setting_changes
        run=lambda values:dict(ignore_container_ids=['a'],ignore_key_containers=[dict(id='a',values=values)])
        self.assertEqual(setting_changes(run('1'),run('1')),[])
        self.assertEqual(setting_changes(run('1'),run('1,2')),['Excluded keys changed.'])

    def test_report_pills_show_every_part_of_a_composite_key(self):
        from reports import key_pills
        pills=key_pills(['id','part'],[['001','<A>']])
        self.assertIn('Each key lists id, part.',pills)
        self.assertIn('<span class="chip key"><span>001</span><span>&lt;A&gt;</span></span>',pills)

    def test_history_lists_cells_compared_for_the_match_percent(self):
        path=self.upload(b'id,a,b\n1,x,y\n2,x,y\n3,x,y\n',b'id,a,b\n1,x,y\n2,x,z\n3,x,y\n')
        self.request(path+'/start',dict(keys=['id']));self.wait(path,lambda j:j['state']=='complete')
        item=next(j for j in self.request('/api/jobs')['jobs'] if path.endswith(j['id']))
        # 3 keys in both files × 2 compared columns, 1 of them mismatched.
        self.assertEqual((item['changed_cells'],item['compared_cells']),(1,6))

    def test_history_can_be_searched_and_filtered_by_status(self):
        # Other tests share this server, so the checks compare the filtered lists with the whole one.
        done=self.upload(b'id,a\n1,x\n',b'id,a\n1,y\n');self.request(done+'/start',dict(keys=['id']));self.wait(done,lambda j:j['state']=='complete')
        waiting=self.upload(b'id,a\n1,x\n',b'id,a\n1,x\n')
        every=self.request('/api/jobs');counts=every['counts']
        self.assertEqual(counts['all'],every['total']);self.assertGreaterEqual(counts['active'],1)
        complete=self.request('/api/jobs?state=complete')
        self.assertEqual(complete['total'],counts['complete']);self.assertTrue(all(j['state']=='complete' for j in complete['jobs']))
        self.assertNotIn(waiting.rsplit('/',1)[1],[j['id'] for j in complete['jobs']])
        name=next(j for j in every['jobs'] if done.endswith(j['id']))['files']['left']['name']
        found=self.request('/api/jobs?q='+name.upper())
        self.assertIn(done.rsplit('/',1)[1],[j['id'] for j in found['jobs']])
        self.assertEqual(self.request('/api/jobs?q=no-such-file-anywhere')['total'],0)
