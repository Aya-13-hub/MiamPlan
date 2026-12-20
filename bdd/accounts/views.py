import secrets
from datetime import timedelta
from rest_framework.throttling import ScopedRateThrottle
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import PasswordResetCode
from .serializers import (
    ChangePasswordSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    PasswordResetVerifySerializer,
    RegisterSerializer,
    UserSerializer,
    

)

User = get_user_model()

CODE_TTL = timedelta(minutes=10)
MAX_ATTEMPTS = 5


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class MeView(generics.RetrieveUpdateDestroyAPIView):
    """GET : profil. PATCH : modifier. DELETE : supprimer le compte (mot de passe requis)."""
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def destroy(self, request, *args, **kwargs):
        user = request.user
        if not user.check_password(request.data.get("password", "")):
            return Response({"detail": "Mot de passe incorrect."}, status=400)
        other_admins = User.objects.filter(is_staff=True, is_active=True).exclude(pk=user.pk)
        if user.is_staff and not other_admins.exists():
            return Response(
                {"detail": "Vous êtes le dernier administrateur : suppression impossible."},
                status=400,
            )
        user.delete()
        return Response(status=204)


class ChangePasswordView(APIView):
    """Changement de mot de passe pour un utilisateur connecté."""
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        s = ChangePasswordSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(s.validated_data["old_password"]):
            return Response(
                {"old_password": ["Mot de passe actuel incorrect."]}, status=400
            )
        try:
            validate_password(s.validated_data["new_password"], user)
        except ValidationError as e:
            return Response({"new_password": list(e.messages)}, status=400)
        user.set_password(s.validated_data["new_password"])
        user.save()
        return Response({"detail": "Mot de passe modifié."})


class PasswordResetRequestView(APIView):
    """Étape 1 : envoie un code à 6 chiffres (valable 10 minutes)."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"
    def post(self, request):
        s = PasswordResetRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=s.validated_data["email"]).first()
        if user:
            code = f"{secrets.randbelow(10**6):06d}"
            PasswordResetCode.objects.filter(user=user, used=False).update(used=True)
            PasswordResetCode.objects.create(user=user, code_hash=make_password(code))
            
            try:
                send_mail(
                    "Votre code MiamPlan",
                    f"Votre code de réinitialisation : {code} (valable 10 minutes).",
                    None,
                    [user.email],
                )
            except Exception as exc:
                print("Envoi d'e-mail impossible :", exc)
        return Response({"detail": "Si ce compte existe, un code a été envoyé."})


class PasswordResetVerifyView(APIView):
    """Étape 2 : vérifie le code sans le consommer."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        s = PasswordResetVerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user, _ = _check_code(s.validated_data["email"], s.validated_data["code"])
        if not user:
            return Response({"detail": "Code invalide ou expiré."}, status=400)
        return Response({"valid": True})


class PasswordResetConfirmView(APIView):
    """Étape 3 : définit le nouveau mot de passe."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"
    def post(self, request):
        s = PasswordResetConfirmSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        user, entry = _check_code(d["email"], d["code"])
        if not user:
            return Response({"detail": "Code invalide ou expiré."}, status=400)
        try:
            validate_password(d["new_password"], user)
        except ValidationError as e:
            return Response({"new_password": list(e.messages)}, status=400)
        user.set_password(d["new_password"])
        user.save()
        entry.used = True
        entry.save(update_fields=["used"])
        return Response({"detail": "Mot de passe modifié."})

def _check_code(email, code):
    """Retourne (user, entry) si le code est valide, sinon (None, None)."""
    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return None, None
    entry = (
        PasswordResetCode.objects.filter(user=user, used=False)
        .order_by("-created_at")
        .first()
    )
    if (
        not entry
        or entry.attempts >= MAX_ATTEMPTS
        or timezone.now() - entry.created_at > CODE_TTL
    ):
        return None, None
    if not check_password(code, entry.code_hash):
        entry.attempts += 1
        entry.save(update_fields=["attempts"])
        return None, None
    return user, entry
