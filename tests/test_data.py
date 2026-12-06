import json, os, unittest
from helpers import ROOT, SAMPLE, dump, load, run

PUBLIC = os.path.join(ROOT, 'tools', 'make_public_data.py')
SAMPLER = os.path.join(ROOT, 'tools', 'make_sample.py')

# what docs/DATA.md allows in a public data.json
NODE_FIELDS = {
    'book': {'label', 'original', 'year', 'lang', 'source'},
    'author': {'label', 'original', 'country', 'years', 'source'},
    'theme': {'label', 'original'},
    'motif': {'label', 'original', 'question', 'questionEn'},
    'field': {'label', 'original', 'level'},
    'award': {'label', 'original'},
}
LINEAGE = {'note', 'how', 'aspect', 'ref', 'refNote'}
EDGE_FIELDS = {'wrote': set(), 'theme': set(), 'motif': set(), 'field': set(), 'award': {'note', 'ref'},
               'influence': LINEAGE, 'cite': LINEAGE, 'mention': LINEAGE}
# edge type -> (allowed source types, allowed target types)
ENDS = {'wrote': ({'author'}, {'book'}), 'theme': ({'book'}, {'theme'}), 'motif': ({'theme'}, {'motif'}),
        'field': ({'book'}, {'field'}), 'award': ({'book', 'author'}, {'award'})}
PREFIX = {'book': 'b-', 'author': 'a-', 'theme': 't-', 'motif': 'm-', 'field': 'f-', 'award': 'aw-'}


def check_public(test, data):
    """Asserts that data follows docs/DATA.md."""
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
        if e['type'] in ('influence', 'cite', 'mention'):
            test.assertTrue(e.get('note'), where + ' has no note')
            for url in e.get('ref', []):
                test.assertRegex(url, r'^https?://', where)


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
    'nodes': [
        {'id': 'a-one', 'type': 'author', 'label': '甲', 'original': 'One', 'country': 'X', 'verified': True},
        {'id': 'a-two', 'type': 'author', 'label': '乙', 'years': '1900–1980'},
        {'id': 'a-hidden', 'type': 'author', 'label': '藏', 'hide': True},
        {'id': 'a-tr', 'type': 'author', 'label': '譯者'},
        {'id': 'b-one', 'type': 'book', 'label': '書', 'year': 1950, 'lang': '英文', 'isbn': '9780000000002',
         'status': '讀完', 'rating': 4.5, 'readLang': '中文', 'rec': '先讀', 'recWhy': 'because', 'byClaude': True,
         'pickWhy': 'x', 'diff': {'lang': '高'}, 'loadEst': {'brain': '高'}, 'series': 'S', 'source': ['https://e.org/b']},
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
         'how': ['自述'], 'ref': ['https://e.org/i'], 'refNote': 'READER 讀的版本才有'},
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
                     'series', 'verified', '讀完', 'private thought', 'my pairing'):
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
        self.assertEqual(book, {'id': 'b-one', 'type': 'book', 'label': '書', 'year': 1950, 'lang': '英文',
                                'source': ['https://e.org/b']})
        line = next(e for e in data['edges'] if e['type'] == 'influence')
        self.assertEqual(line['note'], '乙說過受甲影響。')
        self.assertEqual(line['ref'], ['https://e.org/i'])

    def test_fields_matching_the_pattern_are_dropped(self):
        line = lambda d: next(e for e in d['edges'] if e['type'] == 'influence')
        self.assertIn('refNote', line(self.cut()))
        cut = line(self.cut('READER'))
        self.assertNotIn('refNote', cut)
        self.assertIn('note', cut)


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
