from django.contrib import admin
from django.http import FileResponse
from django.urls import include, path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .settings import BASE_DIR


FRONTEND_DIST = BASE_DIR.parent / 'frontend' / 'dist'


def frontend_index(request):
    return FileResponse(open(FRONTEND_DIST / 'index.html', 'rb'))

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('rides.urls')),
    path('api/auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('assets/<path:path>', serve, {'document_root': FRONTEND_DIST / 'assets'}),
    path('', frontend_index, name='frontend'),
]
