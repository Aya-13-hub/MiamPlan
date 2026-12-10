from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .admin_views import AdminLoginView, AdminUserViewSet

router = DefaultRouter()
router.register("users", AdminUserViewSet, basename="admin-user")

urlpatterns = [
    path("login/", AdminLoginView.as_view()),
    path("", include(router.urls)),
]