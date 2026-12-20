from rest_framework.exceptions import ValidationError
from django.contrib.auth import authenticate, get_user_model
from django.db.models import Count
from rest_framework import serializers, viewsets
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.throttling import ScopedRateThrottle
User = get_user_model()


class AdminLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ident = (request.data.get("email") or request.data.get("username") or "").strip()
        found = User.objects.filter(email__iexact=ident).first()
        user = authenticate(
            username=found.username if found else ident,
            password=request.data.get("password", ""),
        )
        if user is None or not user.is_staff:
            return Response(
                {"detail": "Identifiants incorrects ou compte non autorisé."},
                status=401,
            )
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {"id": user.id, "name": user.full_name, "email": user.email},
        })


class AdminUserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="full_name")
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    role = serializers.CharField(write_only=True, required=False)
    status = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ["id", "name", "email", "password", "role", "status"]

    def to_representation(self, obj):
        data = super().to_representation(obj)
        data.update(
            role="Administrateur" if obj.is_staff else "Utilisateur",
            status="actif" if obj.is_active else "suspendu",
            joined=obj.date_joined.date().isoformat(),
            menus=obj.menus_count if hasattr(obj, "menus_count") else obj.weekly_plans.count(),
        )
        return data

    def validate_email(self, value):
        value = value.lower()
        qs = User.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Un compte existe déjà avec cette adresse.")
        return value

    def _flags(self, data):
        flags = {}
        if "role" in data:
            flags["is_staff"] = data.pop("role") == "Administrateur"
        if "status" in data:
            flags["is_active"] = data.pop("status") == "actif"
        return flags

    def create(self, validated):
        password = validated.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "Mot de passe requis."})
        flags = self._flags(validated)
        return User.objects.create_user(
            username=validated["email"], password=password, **validated, **flags
        )

    def update(self, instance, validated):
        password = validated.pop("password", None)
        flags = self._flags(validated)
        for k, v in {**validated, **flags}.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class AdminUserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.annotate(menus_count=Count("weekly_plans")).order_by("-date_joined")
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminUser]

    def perform_update(self, serializer):
        if serializer.instance.pk == self.request.user.pk:
            data = self.request.data
            if (data.get("role", "Administrateur") != "Administrateur"
                    or data.get("status", "actif") != "actif"):
                raise ValidationError(
                    "Vous ne pouvez pas modifier votre propre rôle ou statut."
                )
        serializer.save()

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError("Vous ne pouvez pas supprimer votre propre compte.")
        instance.delete()