from django.contrib import admin

from .models import Car, DriverProfile, Review, Ride, Tariff


admin.site.register(DriverProfile)
admin.site.register(Car)
admin.site.register(Tariff)
admin.site.register(Ride)
admin.site.register(Review)
