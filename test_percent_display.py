"""A match rate that isn't exactly 100% never displays as 100%, in the HTML report or the workbook, as in the app."""
import unittest

from reports import percent, percent_number


class PercentDisplayTests(unittest.TestCase):
    def test_report_text(self):
        self.assertEqual(percent(99.99999999), '>99.9999%')
        self.assertEqual(percent(100), '100.0000%')
        self.assertEqual(percent(0.000001), '<0.0001%')
        self.assertEqual(percent(0), '0.0000%')
        self.assertEqual(percent(97.77777), '97.7778%')
        self.assertEqual(percent(99.999, 2), '>99.99%')
        self.assertEqual(percent(None), 'N/A')

    def test_workbook_number(self):
        self.assertEqual(percent_number(99.99999999), 99.9999)
        self.assertEqual(percent_number(100), 100)
        self.assertEqual(percent_number(0.000001), 0.0001)
        self.assertEqual(percent_number(0), 0)
        self.assertEqual(percent_number(None), 'N/A')

    def test_one_mismatch_in_millions(self):
        # One mismatched cell in 2,000,000 compared cells: 99.99995% must not read as a clean 100.0000%.
        cells, matched, columns = 1, 1_000_000, 2
        overall = 100 * (1 - cells / (matched * columns))
        self.assertNotEqual(percent(overall), '100.0000%')


if __name__ == '__main__':
    unittest.main()
