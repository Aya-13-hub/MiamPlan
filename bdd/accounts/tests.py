from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import PasswordResetCode

User = get_user_model()


class ApiTestBase(APITestCase):
    def setUp(self):
        super().setUp()
        cache.clear()  # remet à zéro les compteurs de throttling


def make_user(email="user@example.com", password="MotDePasse!2026", **extra):
    return User.objects.create_user(
        username=email, email=email, password=password, full_name="Test User", **extra
    )


class RegisterAndLoginTests(ApiTestBase):
    def test_register_creates_user(self):
        r = self.client.post("/api/auth/register/", {
            "email": "New@Example.com", "full_name": "Nouveau",
            "gender": "other", "password": "MotDePasse!2026",
        })
        self.assertEqual(r.status_code, 201)
        self.assertTrue(User.objects.filter(email="new@example.com").exists())

    def test_register_rejects_duplicate_email(self):
        make_user("dup@example.com")
        r = self.client.post("/api/auth/register/", {
            "email": "DUP@example.com", "full_name": "X",
            "gender": "other", "password": "MotDePasse!2026",
        })
        self.assertEqual(r.status_code, 400)

    def test_register_rejects_weak_password(self):
        r = self.client.post("/api/auth/register/", {
            "email": "weak@example.com", "full_name": "X",
            "gender": "other", "password": "12345678",
        })
        self.assertEqual(r.status_code, 400)

    def test_login_with_email(self):
        make_user("login@example.com", "MotDePasse!2026")
        r = self.client.post("/api/auth/login/", {
            "email": "login@example.com", "password": "MotDePasse!2026",
        })
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)
        self.assertEqual(r.data["user"]["email"], "login@example.com")

    def test_login_wrong_password(self):
        make_user("login@example.com", "MotDePasse!2026")
        r = self.client.post("/api/auth/login/", {
            "email": "login@example.com", "password": "mauvais",
        })
        self.assertEqual(r.status_code, 401)

    def test_me_requires_authentication(self):
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_me_returns_current_user(self):
        user = make_user("me@example.com")
        self.client.force_authenticate(user)
        r = self.client.get("/api/auth/me/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["email"], "me@example.com")


class PasswordResetTests(ApiTestBase):
    def setUp(self):
        super().setUp()
        self.user = make_user("reset@example.com", "AncienMotDePasse!2026")

    def _request_code(self):
        with patch("accounts.views.secrets.randbelow", return_value=123456):
            r = self.client.post("/api/auth/password-reset/", {"email": "reset@example.com"})
        self.assertEqual(r.status_code, 200)

    def test_request_sends_email(self):
        self._request_code()
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("123456", mail.outbox[0].body)

    def test_unknown_email_gives_same_response(self):
        r = self.client.post("/api/auth/password-reset/", {"email": "inconnu@example.com"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_full_flow(self):
        self._request_code()
        r = self.client.post("/api/auth/password-reset/verify/", {
            "email": "reset@example.com", "code": "123456",
        })
        self.assertEqual(r.status_code, 200)
        r = self.client.post("/api/auth/password-reset/confirm/", {
            "email": "reset@example.com", "code": "123456",
            "new_password": "NouveauMotDePasse!2026",
        })
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NouveauMotDePasse!2026"))

    def test_code_cannot_be_reused(self):
        self._request_code()
        payload = {"email": "reset@example.com", "code": "123456",
                   "new_password": "NouveauMotDePasse!2026"}
        self.assertEqual(self.client.post("/api/auth/password-reset/confirm/", payload).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/password-reset/confirm/", payload).status_code, 400)

    def test_wrong_code_is_rejected(self):
        self._request_code()
        r = self.client.post("/api/auth/password-reset/verify/", {
            "email": "reset@example.com", "code": "000000",
        })
        self.assertEqual(r.status_code, 400)

    def test_code_locked_after_max_attempts(self):
        self._request_code()
        for _ in range(5):
            self.client.post("/api/auth/password-reset/verify/", {
                "email": "reset@example.com", "code": "000000",
            })
        r = self.client.post("/api/auth/password-reset/verify/", {
            "email": "reset@example.com", "code": "123456",
        })
        self.assertEqual(r.status_code, 400)

    def test_expired_code_is_rejected(self):
        self._request_code()
        PasswordResetCode.objects.update(created_at=timezone.now() - timedelta(minutes=11))
        r = self.client.post("/api/auth/password-reset/verify/", {
            "email": "reset@example.com", "code": "123456",
        })
        self.assertEqual(r.status_code, 400)


class AdminApiTests(ApiTestBase):
    def test_admin_login_refuses_non_staff(self):
        make_user("simple@example.com", "MotDePasse!2026")
        r = self.client.post("/api/admin/login/", {
            "email": "simple@example.com", "password": "MotDePasse!2026",
        })
        self.assertEqual(r.status_code, 401)

    def test_admin_login_accepts_staff(self):
        make_user("boss@example.com", "MotDePasse!2026", is_staff=True)
        r = self.client.post("/api/admin/login/", {
            "email": "boss@example.com", "password": "MotDePasse!2026",
        })
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)

    def test_user_list_requires_staff(self):
        self.client.force_authenticate(make_user("simple@example.com"))
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)

    def test_staff_can_list_users(self):
        self.client.force_authenticate(make_user("boss@example.com", is_staff=True))
        r = self.client.get("/api/admin/users/")
        self.assertEqual(r.status_code, 200)