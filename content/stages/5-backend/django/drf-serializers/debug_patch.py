original = {"guest": "Ada", "seats": 2}
validated_patch = {"seats": 3}
wrong = dict(validated_patch)
right = {**original, **validated_patch}
print("replacement:", wrong)
print("merge:", right)
print("original:", original)
