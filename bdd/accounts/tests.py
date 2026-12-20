from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from recipes.models import Allergen, Diet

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


class ProfileTests(ApiTestBase):
    def setUp(self):
        super().setUp()
        self.user = make_user("profile@example.com", "MotDePasse!2026")
        self.client.force_authenticate(self.user)

    def test_update_name_and_gender(self):
        r = self.client.patch(
            "/api/auth/me/", {"full_name": "Nouveau Nom", "gender": "male"}, format="json"
        )
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.full_name, "Nouveau Nom")
        self.assertEqual(self.user.gender, "male")

    def test_email_cannot_be_changed(self):
        self.client.patch("/api/auth/me/", {"email": "autre@example.com"}, format="json")
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "profile@example.com")

    def test_update_diets_and_allergies(self):
        diet = Diet.objects.create(name="Vegan")
        allergen = Allergen.objects.create(name="Gluten")
        r = self.client.patch("/api/auth/me/", {
            "diet_preferences": [diet.id], "allergies": [allergen.id],
        }, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(list(self.user.diet_preferences.all()), [diet])
        self.assertEqual(list(self.user.allergies.all()), [allergen])

    def test_change_password(self):
        r = self.client.post("/api/auth/change-password/", {
            "old_password": "MotDePasse!2026", "new_password": "NouveauMotDePasse!2026",
        })
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NouveauMotDePasse!2026"))

    def test_change_password_wrong_old_password(self):
        r = self.client.post("/api/auth/change-password/", {
            "old_password": "mauvais", "new_password": "NouveauMotDePasse!2026",
        })
        self.assertEqual(r.status_code, 400)

    def test_change_password_weak_new_password(self):
        r = self.client.post("/api/auth/change-password/", {
            "old_password": "MotDePasse!2026", "new_password": "12345678",
        })
        self.assertEqual(r.status_code, 400)

    def test_delete_requires_correct_password(self):
        r = self.client.delete("/api/auth/me/", {"password": "mauvais"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.user.pk).exists())

    def test_delete_account(self):
        r = self.client.delete("/api/auth/me/", {"password": "MotDePasse!2026"}, format="json")
        self.assertEqual(r.status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())

    def test_last_admin_cannot_delete_account(self):
        boss = make_user("boss@example.com", "MotDePasse!2026", is_staff=True)
        self.user.delete()
        self.client.force_authenticate(boss)
        r = self.client.delete("/api/auth/me/", {"password": "MotDePasse!2026"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(User.objects.filter(pk=boss.pk).exists())

    def test_register_with_diets_and_allergies(self):
        diet = Diet.objects.create(name="Halal")
        allergen = Allergen.objects.create(name="Lactose")
        r = self.client.post("/api/auth/register/", {
            "email": "full@example.com", "full_name": "Complet", "gender": "female",
            "password": "MotDePasse!2026",
            "diet_preferences": [diet.id], "allergies": [allergen.id],
        }, format="json")
        self.assertEqual(r.status_code, 201)
        user = User.objects.get(email="full@example.com")
        self.assertEqual(list(user.diet_preferences.all()), [diet])
        self.assertEqual(list(user.allergies.all()), [allergen])


class AdminSelfProtectionTests(ApiTestBase):
    def setUp(self):
        super().setUp()
        self.boss = make_user("boss@example.com", "MotDePasse!2026", is_staff=True)
        self.client.force_authenticate(self.boss)

    def test_admin_cannot_delete_self(self):
        r = self.client.delete(f"/api/admin/users/{self.boss.id}/")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.boss.pk).exists())

    def test_admin_cannot_demote_self(self):
        r = self.client.patch(
            f"/api/admin/users/{self.boss.id}/", {"role": "Utilisateur"}, format="json"
        )
        self.assertEqual(r.status_code, 400)
        self.boss.refresh_from_db()
        self.assertTrue(self.boss.is_staff)

    def test_admin_can_delete_other_user(self):
        other = make_user("other@example.com")
        r = self.client.delete(f"/api/admin/users/{other.id}/")
        self.assertEqual(r.status_code, 204)


from django.db import connection
from django.test.utils import CaptureQueriesContext

from recipes.models import WeeklyPlan


class AdminQueryCountTests(ApiTestBase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(make_user("boss@example.com", is_staff=True))

    def _list(self):
        r = self.client.get("/api/admin/users/")
        self.assertEqual(r.status_code, 200)
        return r.data["results"] if isinstance(r.data, dict) else r.data

    def test_menus_count_value(self):
        user = make_user("planner@example.com")
        WeeklyPlan.objects.create(user=user, start_date="2026-12-14", end_date="2026-12-20")
        WeeklyPlan.objects.create(user=user, start_date="2026-12-21", end_date="2026-12-27")
        by_email = {u["email"]: u for u in self._list()}
        self.assertEqual(by_email["planner@example.com"]["menus"], 2)
        self.assertEqual(by_email["boss@example.com"]["menus"], 0)

    def test_query_count_does_not_grow_with_users(self):
        for i in range(3):
            make_user(f"u{i}@example.com")
        with CaptureQueriesContext(connection) as small:
            self._list()
        for i in range(3, 10):
            make_user(f"u{i}@example.com")
        with CaptureQueriesContext(connection) as large:
            self._list()
        self.assertEqual(len(large), len(small))
