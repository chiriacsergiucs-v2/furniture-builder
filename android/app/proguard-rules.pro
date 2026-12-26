# Capacitor finds plugins and their methods by annotation.
-keepattributes *Annotation*
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
