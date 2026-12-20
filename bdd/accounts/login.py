from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.throttling import ScopedRateThrottle
User = get_user_model()


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["username"].required = False
        self.fields["email"] = serializers.EmailField(required=False, write_only=True)

    def validate(self, attrs):
        ident = attrs.get("email") or attrs.get("username") or ""
        user = User.objects.filter(email__iexact=ident).first()
        attrs["username"] = user.username if user else ident
        data = super().validate(attrs)
        data["user"] = {"id": self.user.id, "email": self.user.email,
                        "name": self.user.full_name, "is_staff": self.user.is_staff}
        return data


class EmailLoginView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"