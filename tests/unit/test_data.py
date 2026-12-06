import json, os, re, unittest
from helpers import ROOT, SAMPLE, dump, load, run

PUBLIC = os.path.join(ROOT, 'tools', 'make_public_data.py')
SAMPLER = os.path.join(ROOT, 'tools', 'make_sample.py')
UPGRADE = os.path.join(ROOT, 'tools', 'upgrade_data.py')

# the format every public data.json follows; docs/DATA.md explains the same thing for people
FORMAT = load(os.path.join(ROOT, 'data', 'format.json'))
NODE_FIELDS = {kind: set(spec['fields']) for kind, spec in FORMAT['nodes'].items()}
EDGE_FIELDS = {kind: set(spec['fields']) for kind, spec in FORMAT['edges'].items()}
# edge type -> (allowed source types, allowed target types)
ENDS = {kind: (set(spec['from']), set(spec['to'])) for kind, spec in FORMAT['edges'].items() if 'from' in spec}
PREFIX = {kind: spec['prefix'] for kind, spec in FORMAT['nodes'].items()}


def check_public(test, data):
    """Asserts that data follows docs/DATA.md."""
    test.assertLessEqual(set(data), {'format', 'version', 'nodes', 'edges'})
    test.assertEqual(data.get('format', 1), FORMAT['format'])  # a file that does not say counts as format 1
    if 'version' in data:
        test.assertRegex(data['version'], r'^\d+\.\d+\.\d+$')
    nodes = {n['id']: n for n in data['nodes']}
    test.assertEqual(len(nodes), len(data['nodes']), 'duplicate node ids')
    for n in data['nodes']:
        test.assertIn(n['type'], NODE_FIELDS, n['id'])
        test.assertRegex(n['id'], r'^[A-Za-z0-9-]+$')
        test.assertTrue(n['id'].startswith(PREFIX[n['type']]), n['id'])
        test.assertTrue(n.get('label'), n['id'])
        extra = set(n) - {'id', 'type'} - NODE_FIELDS[n['type']]
        test.assertFalse(extra, '%s carries %s' % (n['id'], extra))
        if 'year' in n:
            test.assertIsInstance(n['year'], int, n['id'])
        for field, pattern in FORMAT['codes'].items():
            if field in n:
                test.assertRegex(n[field], pattern, n['id'])
        if 'level' in n:
            test.assertIn(n['level'], FORMAT['level'], n['id'])
        for url in n.get('source', []):
            test.assertRegex(url, r'^https?://', n['id'])
    used = {x for e in data['edges'] for x in (e['source'], e['target'])}
    test.assertFalse(sorted(set(nodes) - used), 'nodes with no line at all')
    for e in data['edges']:
        where = '%s %s > %s' % (e['type'], e['source'], e['target'])
        test.assertIn(e['type'], EDGE_FIELDS, where)
        test.assertIn(e['source'], nodes, where)
        test.assertIn(e['target'], nodes, where)
        extra = set(e) - {'type', 'source', 'target'} - EDGE_FIELDS[e['type']]
        test.assertFalse(extra, '%s carries %s' % (where, extra))
        if e['type'] in ENDS:
            src, dst = ENDS[e['type']]
            test.assertIn(nodes[e['source']]['type'], src, where)
            test.assertIn(nodes[e['target']]['type'], dst, where)
        if e['type'] in FORMAT['lineage']:
            test.assertTrue(e.get('note'), where + ' has no note')
            test.assertFalse(set(e.get('how', [])) - set(FORMAT['how']), where)
            test.assertFalse(set(e.get('aspect', [])) - set(FORMAT['aspect']), where)
            for url in e.get('ref', []):
                test.assertRegex(url, r'^https?://', where)


class FormatTest(unittest.TestCase):
    """data/format.json is the one description of the format; these keep the other places that speak of it in step."""

    def test_the_guide_for_people_names_everything_in_the_format(self):
        with open(os.path.join(ROOT, 'docs', 'DATA.md'), encoding='utf-8') as f:
            guide = f.read()
        words = set(FORMAT['nodes']) | set(FORMAT['edges']) | set(FORMAT['how']) | set(FORMAT['aspect']) | set(FORMAT['level'])
        words |= {spec['prefix'] for spec in FORMAT['nodes'].values()}
        words |= {f for spec in list(FORMAT['nodes'].values()) + list(FORMAT['edges'].values()) for f in spec['fields']}
        self.assertEqual(sorted(w for w in words if '`%s`' % w not in guide), [])
        self.assertIn('`version`', guide)
        self.assertIn('`format`', guide)

    def test_the_page_has_words_in_both_languages_for_every_how_and_aspect(self):
        with open(os.path.join(ROOT, 'src', 'js', 'i18n.js'), encoding='utf-8') as f:
            words = f.read()
        table = lambda name: set(re.findall(r'^  "?([\w-]+)"?: \["[^"]+", "[^"]+"\],$',
                                            words[words.index('const %s = {' % name):].split('};')[0], re.M))
        self.assertEqual(table('HOW'), set(FORMAT['how']))
        self.assertEqual(table('ASP'), set(FORMAT['aspect']))

    def test_the_old_words_lead_to_codes_the_format_allows(self):
        was = load(os.path.join(ROOT, 'data', 'format-1-values.json'))
        self.assertEqual(sorted(was['how'].values()), sorted(FORMAT['how']))
        self.assertEqual(sorted(was['aspect'].values()), sorted(FORMAT['aspect']))
        self.assertEqual(sorted(was['level'].values()), sorted(FORMAT['level']))
        for kind in ('lang', 'country'):
            for word, code in was[kind].items():
                self.assertRegex(code, FORMAT['codes'][kind], word)

    def test_lineage_types_are_edge_types(self):
        self.assertLessEqual(set(FORMAT['lineage']), set(FORMAT['edges']))


class SampleDataTest(unittest.TestCase):
    def test_sample_follows_the_documented_format(self):
        check_public(self, load(SAMPLE))

    def test_sample_lineage_lines_all_cite_a_source(self):
        for e in load(SAMPLE)['edges']:
            if e['type'] == 'influence':
                self.assertTrue(e.get('ref'), '%s > %s' % (e['source'], e['target']))

    def test_sample_questions_come_in_english_too(self):
        for n in load(SAMPLE)['nodes']:
            if n['type'] == 'motif':
                self.assertTrue(n.get('questionEn'), n['id'])

    def test_sample_has_every_kind_of_node(self):
        self.assertEqual({n['type'] for n in load(SAMPLE)['nodes']}, set(NODE_FIELDS))


FULL = {
    'format': 2,
    'nodes': [
        {'id': 'a-one', 'type': 'author', 'label': '甲', 'original': 'One', 'country': 'FR', 'countryNote': '生於某地',
         'countryNoteEn': 'born somewhere', 'verified': True},
        {'id': 'a-two', 'type': 'author', 'label': '乙', 'years': '1900–1980'},
        {'id': 'a-hidden', 'type': 'author', 'label': '藏', 'hide': True},
        {'id': 'a-tr', 'type': 'author', 'label': '譯者'},
        {'id': 'b-one', 'type': 'book', 'label': '書', 'year': 1950, 'lang': 'en', 'isbn': '9780000000002',
         'status': 'done', 'rating': 4.5, 'readLang': 'zh', 'rec': '先讀', 'recWhy': 'because', 'byClaude': True,
         'pickWhy': 'x', 'diff': {'lang': 'high'}, 'loadEst': {'brain': 'high'}, 'series': 'S', 'source': ['https://e.org/b']},
        {'id': 't-one', 'type': 'theme', 'label': '題', 'original': 'Theme'},
        {'id': 'm-one', 'type': 'motif', 'label': '母', 'original': 'Motif', 'question': '?'},
        {'id': 'd-1950', 'type': 'decade', 'label': '1950 年代'},
        {'id': 'fm-one', 'type': 'form', 'label': '形式'},
    ],
    'edges': [
        {'id': 'e-1', 'type': 'wrote', 'source': 'a-one', 'target': 'b-one'},
        {'id': 'e-2', 'type': 'translated', 'source': 'a-tr', 'target': 'b-one', 'note': '某出版社 2010'},
        {'id': 'e-3', 'type': 'theme', 'source': 'b-one', 'target': 't-one', 'note': 'private thought'},
        {'id': 'e-4', 'type': 'motif', 'source': 't-one', 'target': 'm-one'},
        {'id': 'e-5', 'type': 'decade', 'source': 'b-one', 'target': 'd-1950'},
        {'id': 'e-6', 'type': 'form', 'source': 'b-one', 'target': 'fm-one'},
        {'id': 'e-7', 'type': 'influence', 'source': 'a-one', 'target': 'a-two', 'note': '乙說過受甲影響。',
         'how': ['own-account'], 'aspect': ['style'], 'ref': ['https://e.org/i'], 'refNote': 'READER 讀的版本才有'},
        {'id': 'e-8', 'type': 'influence', 'source': 'a-hidden', 'target': 'a-two', 'note': 'x'},
        {'id': 'e-9', 'type': 'pair', 'source': 'b-one', 'target': 'b-one', 'note': 'my pairing'},
    ],
}


class MakePublicDataTest(unittest.TestCase):
    def cut(self, *extra):
        out = dump({})
        p = run(PUBLIC, dump(FULL), out, *extra)
        self.assertEqual(p.returncode, 0, p.stderr)
        return load(out)

    def test_output_follows_the_documented_format(self):
        check_public(self, self.cut())

    def test_personal_fields_are_dropped(self):
        text = json.dumps(self.cut(), ensure_ascii=False)
        for word in ('isbn', 'status', 'rating', 'readLang', 'rec', 'byClaude', 'pickWhy', 'diff', 'loadEst',
                     'series', 'verified', 'done', 'private thought', 'my pairing'):
            self.assertNotIn(word, text)

    def test_personal_node_and_edge_types_are_dropped(self):
        data = self.cut()
        self.assertEqual({n['id'] for n in data['nodes']}, {'a-one', 'a-two', 'b-one', 't-one', 'm-one'})
        self.assertEqual({e['type'] for e in data['edges']}, {'wrote', 'theme', 'motif', 'influence'})

    def test_nodes_left_without_a_line_are_dropped(self):
        # a-tr only had a private "translated" line: once that is cut, the translator must not stay behind as an empty writer
        data = self.cut()
        self.assertNotIn('a-tr', {n['id'] for n in data['nodes']})
        self.assertNotIn('譯者', json.dumps(data, ensure_ascii=False))

    def test_english_question_survives(self):
        full = json.loads(json.dumps(FULL))
        next(n for n in full['nodes'] if n['id'] == 'm-one')['questionEn'] = 'Why?'
        out = dump({})
        self.assertEqual(run(PUBLIC, dump(full), out).returncode, 0)
        self.assertEqual(next(n for n in load(out)['nodes'] if n['id'] == 'm-one')['questionEn'], 'Why?')

    def test_hidden_nodes_and_their_edges_are_dropped(self):
        data = self.cut()
        self.assertNotIn('a-hidden', {n['id'] for n in data['nodes']})
        self.assertEqual(len([e for e in data['edges'] if e['type'] == 'influence']), 1)

    def test_public_fields_survive(self):
        data = self.cut()
        book = next(n for n in data['nodes'] if n['id'] == 'b-one')
        self.assertEqual(book, {'id': 'b-one', 'type': 'book', 'label': '書', 'year': 1950, 'lang': 'en',
                                'source': ['https://e.org/b']})
        line = next(e for e in data['edges'] if e['type'] == 'influence')
        self.assertEqual(line['note'], '乙說過受甲影響。')
        self.assertEqual(line['ref'], ['https://e.org/i'])
        self.assertEqual((line['how'], line['aspect']), (['own-account'], ['style']))
        writer = next(n for n in data['nodes'] if n['id'] == 'a-one')
        self.assertEqual((writer['country'], writer['countryNote'], writer['countryNoteEn']), ('FR', '生於某地', 'born somewhere'))

    def test_a_file_in_the_old_format_is_refused(self):
        old = json.loads(json.dumps(FULL))
        del old['format']
        p = run(PUBLIC, dump(old), dump({}))
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('upgrade_data.py', p.stderr)

    def test_the_pattern_also_cleans_lists_and_refuses_to_publish_a_matching_node(self):
        full = json.loads(json.dumps(FULL))
        line = next(e for e in full['edges'] if e['id'] == 'e-7')
        line['ref'] = ['https://e.org/i', 'https://blog.example/READER/post']
        out = dump({})
        self.assertEqual(run(PUBLIC, dump(full), out, 'READER').returncode, 0)
        self.assertEqual(next(e for e in load(out)['edges'] if e['type'] == 'influence')['ref'], ['https://e.org/i'])
        next(n for n in full['nodes'] if n['id'] == 'a-one')['label'] = 'READER 的朋友'
        out = dump({})
        p = run(PUBLIC, dump(full), out, 'READER')
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('a-one', p.stderr)
        self.assertEqual(load(out), {})

    def test_dataset_version_is_written_when_given(self):
        self.assertNotIn('version', self.cut())
        data = self.cut('', '1.2.0')
        self.assertEqual(data['version'], '1.2.0')
        self.assertEqual(list(data)[:2], ['format', 'version'])
        self.assertIn('refNote', next(e for e in data['edges'] if e['type'] == 'influence'))  # "" drops nothing
        self.assertNotEqual(run(PUBLIC, dump(FULL), dump({}), '', 'next').returncode, 0)

    def test_fields_matching_the_pattern_are_dropped(self):
        line = lambda d: next(e for e in d['edges'] if e['type'] == 'influence')
        self.assertIn('refNote', line(self.cut()))
        cut = line(self.cut('READER'))
        self.assertNotIn('refNote', cut)
        self.assertIn('note', cut)


OLD = {
    'nodes': [
        {'id': 'a-one', 'type': 'author', 'label': '甲', 'country': '美國（生於德國）', 'years': '1900–1980'},
        {'id': 'a-two', 'type': 'author', 'label': '乙', 'country': '俄羅斯'},
        {'id': 'a-three', 'type': 'author', 'label': '丙', 'country': '生於加拿大'},
        {'id': 'b-one', 'type': 'book', 'label': '書', 'lang': '古希臘文', 'readLang': '中文', 'rec': '中文譯本',
         'loadEst': {'brain': '高', 'time': '要整塊'}, 'diff': {'lang': '低', 'pre': '中'}},
        {'id': 'f-one', 'type': 'field', 'label': '文學', 'level': '大類'},
    ],
    'edges': [
        {'type': 'wrote', 'source': 'a-one', 'target': 'b-one'},
        {'type': 'influence', 'source': 'a-one', 'target': 'a-two', 'note': 'n', 'how': ['自述', '評論'], 'aspect': ['啟蒙']},
        {'type': 'influence', 'source': 'a-three', 'target': 'a-two', 'note': 'n'},
        {'type': 'field', 'source': 'b-one', 'target': 'f-one'},
    ],
}


class UpgradeDataTest(unittest.TestCase):
    def upgrade(self, data):
        out = dump({})
        return run(UPGRADE, dump(data), out), out

    def test_words_become_codes_and_everything_else_stays(self):
        p, out = self.upgrade(OLD)
        self.assertEqual(p.returncode, 0, p.stderr)
        new = load(out)
        self.assertEqual(new['format'], 2)
        node = {n['id']: n for n in new['nodes']}
        self.assertEqual(node['a-one'], {'id': 'a-one', 'type': 'author', 'label': '甲', 'country': 'US',
                                         'countryNote': '生於德國', 'countryNoteEn': 'born in Germany', 'years': '1900–1980'})
        self.assertEqual(node['a-two']['country'], 'RU')
        self.assertNotIn('country', node['a-three'])
        self.assertEqual((node['a-three']['countryNote'], node['a-three']['countryNoteEn']), ('生於加拿大', 'born in Canada'))
        self.assertEqual(node['b-one'], {'id': 'b-one', 'type': 'book', 'label': '書', 'lang': 'grc', 'readLang': 'zh',
                                         'rec': '中文譯本', 'loadEst': {'brain': 'high', 'time': 'block'},
                                         'diff': {'lang': 'low', 'pre': 'mid'}})
        self.assertEqual(node['f-one']['level'], 'broad')
        line = new['edges'][1]
        self.assertEqual((line['how'], line['aspect'], line['note']), (['own-account', 'critics'], ['first-spark'], 'n'))

    def test_the_public_part_of_the_result_follows_the_format(self):
        p, out = self.upgrade(OLD)
        public = dump({})
        self.assertEqual(run(PUBLIC, out, public).returncode, 0)
        check_public(self, load(public))

    def test_a_word_without_a_code_stops_the_conversion_and_is_named(self):
        for change, named in ((lambda d: d['nodes'][3].update(lang='火星文'), 'lang: 火星文'),
                              (lambda d: d['nodes'][0].update(country='亞特蘭提斯'), 'country: 亞特蘭提斯'),
                              (lambda d: d['nodes'][0].update(country='美國（住過很多地方）'), 'country note: 住過很多地方'),
                              (lambda d: d['edges'][1].update(how=['聽說']), 'how: 聽說'),
                              (lambda d: d['nodes'][3].update(diff={'lang': '極高'}), 'diff.lang: 極高')):
            data = json.loads(json.dumps(OLD))
            change(data)
            p, out = self.upgrade(data)
            self.assertNotEqual(p.returncode, 0, named)
            self.assertIn(named, p.stderr)
            self.assertEqual(load(out), {}, 'nothing is written')

    def test_a_file_already_converted_is_refused(self):
        p, out = self.upgrade(OLD)
        again, _ = self.upgrade(load(out))
        self.assertNotEqual(again.returncode, 0)
        self.assertIn('format 2', again.stderr)

    def test_other_top_level_keys_are_kept(self):
        p, out = self.upgrade(dict(OLD, version=2, updated='2026-12-01'))
        self.assertEqual(p.returncode, 0, p.stderr)
        new = load(out)
        self.assertEqual((new['format'], new['version'], new['updated']), (2, 2, '2026-12-01'))

    def test_empty_values_are_copied_as_they_are(self):
        data = json.loads(json.dumps(OLD))
        data['nodes'][0].update(country=None)
        data['nodes'][3].update(lang='', readLang=None, diff={'lang': ''}, loadEst=None)
        data['edges'][1].update(how=[], aspect=None)
        p, out = self.upgrade(data)
        self.assertEqual(p.returncode, 0, p.stderr)
        new = load(out)
        self.assertIsNone(new['nodes'][0]['country'])
        self.assertEqual([new['nodes'][3][k] for k in ('lang', 'readLang', 'diff', 'loadEst')], ['', None, {'lang': ''}, None])
        self.assertEqual((new['edges'][1]['how'], new['edges'][1]['aspect']), ([], None))

    def test_a_single_word_for_how_and_a_status_on_a_node_are_converted_too(self):
        data = json.loads(json.dumps(OLD))
        data['edges'][1].update(how='自述')
        data['nodes'][3].update(status='讀完')
        p, out = self.upgrade(data)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(load(out)['edges'][1]['how'], 'own-account')
        self.assertEqual(load(out)['nodes'][3]['status'], 'done')
        data['edges'][1].update(how='聽說')
        p, out = self.upgrade(data)
        self.assertIn('how: 聽說', p.stderr)
        self.assertEqual(load(out), {}, 'nothing is written')

    def test_every_node_and_line_is_kept_in_order(self):
        p, out = self.upgrade(OLD)
        new = load(out)
        self.assertEqual([n['id'] for n in new['nodes']], [n['id'] for n in OLD['nodes']])
        self.assertEqual([(e['type'], e['source'], e['target']) for e in new['edges']],
                         [(e['type'], e['source'], e['target']) for e in OLD['edges']])


class MakeSampleTest(unittest.TestCase):
    def cut(self, *seeds):
        out = dump({})
        return run(SAMPLER, SAMPLE, out, *seeds), out

    def test_sample_of_a_sample_is_closed_and_valid(self):
        p, out = self.cut('a-kafka', 'a-camus')
        self.assertEqual(p.returncode, 0, p.stderr)
        data = load(out)
        check_public(self, data)
        authors = {n['id'] for n in data['nodes'] if n['type'] == 'author'}
        self.assertEqual(authors, {'a-kafka', 'a-camus'})
        full = load(SAMPLE)
        books = {e['target'] for e in full['edges'] if e['type'] == 'wrote' and e['source'] in authors}
        self.assertEqual({n['id'] for n in data['nodes'] if n['type'] == 'book'}, books)

    def test_unknown_seed_fails(self):
        p, _ = self.cut('a-nobody')
        self.assertNotEqual(p.returncode, 0)


if __name__ == '__main__':
    unittest.main()
