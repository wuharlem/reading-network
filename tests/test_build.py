import unittest
from helpers import build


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

    def test_unknown_mode_fails(self):
        p, html = build('everything')
        self.assertNotEqual(p.returncode, 0)
        self.assertIsNone(html)

    def test_build_is_deterministic(self):
        self.assertEqual(build('public')[1], build('public')[1])


if __name__ == '__main__':
    unittest.main()
