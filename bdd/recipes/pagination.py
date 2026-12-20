from rest_framework.pagination import PageNumberPagination


class OptionalPagination(PageNumberPagination):
    """Pagine seulement si le client envoie ?page= ou ?page_size=."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100

    def paginate_queryset(self, queryset, request, view=None):
        params = request.query_params
        if "page" not in params and "page_size" not in params:
            return None
        return super().paginate_queryset(queryset, request, view)
