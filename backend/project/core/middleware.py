from django.http import Http404

from .views import not_found


class Simple404Middleware:
    """Serve the plain 404 page for every Http404, including ones raised
    inside views while DEBUG is on (Django would render its technical page)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_exception(self, request, exception):
        if isinstance(exception, Http404):
            return not_found(request, exception)
        return None
