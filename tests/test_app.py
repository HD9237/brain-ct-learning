import unittest
from pathlib import Path
from streamlit.testing.v1 import AppTest

class PageTests(unittest.TestCase):
    def test_public_demo_and_controls(self):
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'public_app.py'), default_timeout=30).run()
        self.assertFalse(app.exception)
        self.assertTrue(app.sidebar.text_input[0].disabled)
        self.assertTrue(app.sidebar.button[0].disabled)
        app.sidebar.button[-1].click().run()
        self.assertFalse(app.exception)
        app.slider[0].set_value(4).run()
        self.assertFalse(app.exception)
        app.sidebar.selectbox[0].select('M1')
        app.sidebar.selectbox[1].select('丘脑')
        app.run()
        self.assertFalse(app.exception)
        self.assertIn('M1', app.subheader[0].value)
        self.assertIn('丘脑', app.subheader[1].value)
        app.sidebar.selectbox[0].select('ICA 颈内动脉颈段').run()
        self.assertFalse(app.exception)
        self.assertIn('ICA', app.subheader[0].value)

if __name__ == '__main__': unittest.main()
