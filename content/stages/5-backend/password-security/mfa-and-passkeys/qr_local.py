import pyotp
import qrcode
import qrcode.image.svg

uri = pyotp.TOTP(pyotp.random_base32()).provisioning_uri(
    name="learner@example.test", issuer_name="Practice App"
)
image = qrcode.make(uri, image_factory=qrcode.image.svg.SvgPathImage)
image.save("enroll.svg")  # serve from memory or a private response in real code
print("wrote enroll.svg")
