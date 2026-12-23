#!/usr/bin/env python3
"""Tests for render.py — run with: python3 test_render.py"""
import sys, unittest
sys.path.insert(0, __file__.rsplit('/', 1)[0])

from render import highlight, parse, VALID_BADGES


class TestHighlight(unittest.TestCase):
    def test_keyword_ts(self):
        result = highlight('const x = 1', 'ts')
        self.assertIn('<span class="k">const</span>', result)

    def test_string_ts(self):
        result = highlight('const s = "hello"', 'ts')
        self.assertIn('<span class="s">&quot;hello&quot;</span>', result)

    def test_comment_ts(self):
        result = highlight('x(); // note', 'ts')
        self.assertIn('<span class="c">// note</span>', result)

    def test_function_call_ts(self):
        result = highlight('fetchUser(id)', 'ts')
        self.assertIn('<span class="f">fetchUser</span>', result)

    def test_keyword_py(self):
        result = highlight('def foo():', 'py')
        self.assertIn('<span class="k">def</span>', result)

    def test_comment_sh(self):
        result = highlight('git status # check', 'sh')
        self.assertIn('<span class="c"># check</span>', result)

    def test_text_lang(self):
        result = highlight('<b>raw</b>', 'text')
        self.assertEqual(result, '&lt;b&gt;raw&lt;/b&gt;')

    def test_html_escape(self):
        result = highlight('a < b && c > d', 'ts')
        self.assertIn('&lt;', result)
        self.assertIn('&amp;&amp;', result)


class TestParse(unittest.TestCase):
    def _parse(self, text):
        return parse(text)

    def test_single_card_no_badge(self):
        text = '@@ | My card\n line one\n line two\n'
        lang, cards = self._parse(text)
        self.assertEqual(lang, 'ts')
        self.assertEqual(len(cards), 1)
        badge, title, lines = cards[0]
        self.assertEqual(badge, '')
        self.assertEqual(title, 'My card')
        self.assertEqual(len(lines), 2)

    def test_before_after_english(self):
        text = 'lang: py\n@@ Before | Old\n x = 1\n@@ After | New\n+x = 2\n'
        lang, cards = self._parse(text)
        self.assertEqual(lang, 'py')
        self.assertEqual(len(cards), 2)
        self.assertEqual(cards[0][0], 'Before')
        self.assertEqual(cards[1][0], 'After')

    def test_before_after_korean(self):
        text = '@@ 전 | 이전\n x\n@@ 후 | 이후\n+y\n'
        lang, cards = self._parse(text)
        self.assertEqual(cards[0][0], '전')
        self.assertEqual(cards[1][0], '후')

    def test_del_add_markers(self):
        text = '@@ Before | card\n unchanged\n-removed\n+added\n'
        _, cards = self._parse(text)
        lines = cards[0][2]
        self.assertEqual(lines[0][0], ' ')
        self.assertEqual(lines[1][0], '-')
        self.assertEqual(lines[2][0], '+')

    def test_trailing_blank_lines_stripped(self):
        text = '@@ | card\n line\n\n\n'
        _, cards = self._parse(text)
        self.assertEqual(len(cards[0][2]), 1)

    def test_valid_badges(self):
        self.assertIn('Before', VALID_BADGES)
        self.assertIn('After', VALID_BADGES)
        self.assertIn('전', VALID_BADGES)
        self.assertIn('후', VALID_BADGES)
        self.assertIn('', VALID_BADGES)


class TestParseErrors(unittest.TestCase):
    def _exit_message(self, text):
        with self.assertRaises(SystemExit) as ctx:
            parse(text)
        return str(ctx.exception)

    def test_no_cards(self):
        msg = self._exit_message('lang: ts\n')
        self.assertIn('no cards found', msg)

    def test_empty_card(self):
        msg = self._exit_message('@@ | card\n')
        self.assertIn('no code lines', msg)

    def test_bad_lang(self):
        msg = self._exit_message('lang: ruby\n@@ | card\n line\n')
        self.assertIn('lang must be one of', msg)

    def test_bad_header(self):
        msg = self._exit_message('@@ invalid | card\n line\n')
        self.assertIn('card header must be one of', msg)

    def test_header_missing_title(self):
        msg = self._exit_message('@@ Before | \n line\n')
        self.assertIn('card header must be one of', msg)

    def test_line_bad_first_char(self):
        msg = self._exit_message('@@ | card\nxbadline\n')
        self.assertIn('must start with a space, +, or -', msg)

    def test_tab_rejected(self):
        msg = self._exit_message('@@ | card\n\tcode\n')
        self.assertIn('use spaces, not tabs', msg)

    def test_too_many_lines(self):
        lines = '\n'.join(f' line{i}' for i in range(20))
        msg = self._exit_message(f'@@ | card\n{lines}\n')
        self.assertIn('lines (max', msg)

    def test_non_header_before_first_card(self):
        msg = self._exit_message('some text\n@@ | card\n line\n')
        self.assertIn('only "lang:" is allowed', msg)


if __name__ == '__main__':
    unittest.main(verbosity=2)
