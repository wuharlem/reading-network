import re
import unittest
from helpers import build

# interface words whose key is put together in the code (t(MAPT[kind]+"Sub")), so the key never appears whole
BUILT_KEYS = {'mapLanesSub', 'mapSunSub'}
# words only the personal layer reads; the public page carries them unused until the builder is split up
PERSONAL_ONLY = {'mine', 'pick', 'myRead', 'status', 'rating', 'fin', 'readLang', 'translator', 'series', 'load', 'diff', 'rec', 'est',
                 'yours', 'recent', 'translated', 'form', 'avg', 'noneHere', 'before', 'editHint', 'localOnly', 'localNote', 'saveFail'}


def words(html):
    """The keys of the Chinese and English interface words in a built page, and the page without those two tables."""
    a, b, c = html.index(' zh:{brand'), html.index(' en:{brand'), html.index('const HOW=')
    keys = lambda block: re.findall(r'(?:(?<=[,{])|(?<=\n  )|(?<=\n ))([A-Za-z][A-Za-z0-9]*):(?=["\'(]|[a-z]\w*=>)', block)
    return keys(html[a:b]), keys(html[b:c]), html[:a] + html[c:]


class BuildTest(unittest.TestCase):
    def test_public_builds_a_complete_page(self):
        p, html = build('public')
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertTrue(html.startswith('<!DOCTYPE html>'))
        self.assertIn('</html>', html)
        self.assertIn('fetch("data.json"', html)

    def test_public_has_maps_and_path_finder(self):
        _, html = build('public')
        for needle in ('map-lanes', 'map-sun', 'pathPage', 'd3.min.js'):
            self.assertIn(needle, html)

    def test_public_has_no_personal_layer(self):
        _, html = build('public')
        for needle in ('my-rating', 'reading-network-overlay-v1', 'bootState(){', 'function myBook'):
            self.assertNotIn(needle, html)

    def test_personal_adds_the_personal_layer(self):
        p, html = build('personal')
        self.assertEqual(p.returncode, 0, p.stderr)
        for needle in ('my-rating', 'function myBook', 'localStorage', 'localOnly'):
            self.assertIn(needle, html)

    def test_private_is_an_alias_of_personal(self):
        _, a = build('personal')
        _, b = build('private')
        self.assertEqual(a, b)

    def test_data_url_is_written_into_the_page(self):
        url = 'https://example.org/my/data.json'
        _, html = build('public', url)
        self.assertIn('fetch("%s"' % url, html)
        self.assertNotIn('fetch("data.json"', html)

    def test_data_url_is_escaped(self):
        _, html = build('public', 'https://example.org/a"b.json')
        self.assertIn(r'fetch("https://example.org/a\"b.json"', html)

    def test_page_describes_itself_for_tabs_and_share_previews(self):
        _, html = build('public')
        self.assertIn('<title>閱讀網絡 Reading Network</title>', html)
        for needle in ('<meta name="description"', 'property="og:title"', 'property="og:description"', '<link rel="icon"'):
            self.assertIn(needle, html)
        self.assertNotIn('<title>閱讀網絡 公開版', html)
        self.assertFalse('SITE_META' in html)

    def test_share_preview_address_needs_a_site_url(self):
        _, html = build('public')
        self.assertNotIn('og:url', html)
        self.assertNotIn('og:image', html)
        _, html = build('public', env={'SITE_URL': 'https://someone.github.io/books'})
        self.assertIn('<meta property="og:url" content="https://someone.github.io/books/">', html)
        self.assertIn('<meta property="og:image" content="https://someone.github.io/books/og.png">', html)

    def test_footer_points_to_the_original_repositories_by_default(self):
        _, html = build('public')
        self.assertIn('const REPO="https://github.com/wuharlem/reading-network", DATA_REPO="https://github.com/wuharlem/reading-network-data";', html)

    def test_footer_repositories_follow_the_environment(self):
        _, html = build('public', env={'SITE_REPO': 'someone/books', 'DATA_REPO': 'someone/books-data'})
        self.assertIn('const REPO="https://github.com/someone/books", DATA_REPO="https://github.com/someone/books-data";', html)
        self.assertNotIn('github.com/wuharlem', html)

    def test_bad_site_settings_fail(self):
        for env in ({'SITE_URL': 'javascript:alert(1)'}, {'SITE_URL': 'https://a.b/"><script>'}, {'SITE_REPO': 'not a repo'}, {'DATA_REPO': 'a/b/c'}):
            p, html = build('public', env=env)
            self.assertNotEqual(p.returncode, 0, env)
            self.assertIsNone(html)

    def test_removed_maps_and_old_search_stay_out(self):
        for mode in ('public', 'personal'):
            _, html = build(mode)
            for needle in ('groupOfBook', 'groupOfAuthor', 'nearBooks', 'mhull', 'map-all', 'drawSearch', 'graph.html'):
                self.assertNotIn(needle, html, mode)

    def test_interface_words_match_in_both_languages_and_are_all_used(self):
        for mode in ('public', 'personal'):
            _, html = build(mode)
            zh, en, rest = words(html)
            self.assertEqual(set(zh), set(en), mode)
            self.assertEqual(len(zh), len(set(zh)), 'a word is defined twice in ' + mode)
            known = BUILT_KEYS | (PERSONAL_ONLY if mode == 'public' else set())
            unused = [k for k in zh if '"%s"' % k not in rest and k not in known]
            self.assertEqual(unused, [], 'words nothing reads in the %s page' % mode)

    def test_unknown_mode_fails(self):
        p, html = build('everything')
        self.assertNotEqual(p.returncode, 0)
        self.assertIsNone(html)

    def test_build_is_deterministic(self):
        self.assertEqual(build('public')[1], build('public')[1])


if __name__ == '__main__':
    unittest.main()
