FIELDS = ("guest", "seats")
original = {"guest": "Ada", "seats": 2}
validated_patch = {"seats": 3}
wrong = dict(validated_patch)
also_wrong = {name: validated_patch.get(name) for name in FIELDS}
right = {**original, **validated_patch}
print("replacement:", wrong)
print("get over every field:", also_wrong)
print("merge:", right)
print("original:", original)
