import pyotp
import qrcode
import qrcode.image.svg

uri = pyotp.TOTP(pyotp.random_base32()).provisioning_uri(
    name="learner@example.test", issuer_name="Practice App"
)
image = qrcode.make(uri, image_factory=qrcode.image.svg.SvgPathImage)
# Serve from memory or a private response in real code.
with open("enroll.svg", "wb") as file:
    image.save(file)
print("wrote enroll.svg")
