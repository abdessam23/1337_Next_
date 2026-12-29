from django.http import HttpResponse

NOT_FOUND_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>404 error not found</title>
<style>
body { margin: 0; background: #fff; color: #000; font-family: sans-serif; }
main { display: flex; align-items: center; justify-content: center; height: 100vh; }
h1 { font-size: 1.5rem; font-weight: 400; margin: 0; }
</style>
</head>
<body>
<main><h1>404 error not found</h1></main>
</body>
</html>
"""

def not_found(request, exception=None):
    return HttpResponse(NOT_FOUND_PAGE, status=404, content_type="text/html")
