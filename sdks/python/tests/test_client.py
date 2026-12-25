import io
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from utilora import Client, UtiloraError

class ClientTest(unittest.TestCase):
    @patch('utilora.urlopen')
    def test_execute(self, urlopen):
        response = io.BytesIO(b'{"state":"completed","output":{"value":30}}')
        urlopen.return_value.__enter__.return_value = response
        client = Client('https://api.example.org', 'secret', 5)
        result = client.execute('percentage_calculator', {'mode':'of','a':20,'b':150})
        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_header('Authorization'), 'Bearer secret')
        self.assertEqual(json.loads(request.data), {'mode':'of','a':20,'b':150})
        self.assertEqual(result['output']['value'], 30)

    @patch('utilora.urlopen')
    def test_http_error(self, urlopen):
        urlopen.side_effect = HTTPError('https://api.example.org', 429, 'quota', {}, io.BytesIO(b'{"error":{"code":"QUOTA_EXCEEDED"}}'))
        with self.assertRaises(UtiloraError) as caught:
            Client('https://api.example.org').usage()
        self.assertEqual(caught.exception.status, 429)
        self.assertEqual(caught.exception.code, 'QUOTA_EXCEEDED')

if __name__ == '__main__':
    unittest.main()
