import lab

client = lab.token_client(lab.ALICE_TOKEN)
print("visible IDs:", [row["id"] for row in client.get("/notes/").data])
print("own detail:", client.get("/notes/1/").status_code)
print("other detail:", client.get("/notes/2/").status_code)
print("other update:", client.patch("/notes/2/", {"title": "stolen"}, format="json").status_code)
print("other delete:", client.delete("/notes/2/").status_code)

created = client.post("/notes/", {"title": "New", "owner": lab.bob.pk}, format="json")
print("create:", created.status_code, "owner:", created.data["owner"])
updated = client.patch("/notes/1/", {"title": "Revised", "owner": lab.bob.pk}, format="json")
print("update:", updated.status_code, "owner:", updated.data["owner"])
print("Bob's title:", lab.Note.objects.get(pk=2).title)
