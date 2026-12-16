class SearchIndex:
    def __init__(self) -> None:
        self.documents: dict[int, str] = {}
        self.terms_by_document: dict[int, set[str]] = {}
        self.postings: dict[str, set[int]] = {}

    def delete(self, doc_id: int) -> None:
        for term in self.terms_by_document.pop(doc_id, set()):
            members = self.postings[term]
            members.remove(doc_id)
            if not members:
                del self.postings[term]
        self.documents.pop(doc_id, None)

    def put(self, doc_id: int, text: str) -> None:
        terms = set(text.lower().split())
        self.delete(doc_id)
        self.documents[doc_id] = text
        self.terms_by_document[doc_id] = terms
        for term in terms:
            self.postings.setdefault(term, set()).add(doc_id)

    def search(self, query: str) -> list[int]:
        terms = set(query.lower().split())
        if not terms:
            return []
        lists = [self.postings.get(term, set()) for term in terms]
        lists.sort(key=len)
        matches = lists[0].copy()
        for members in lists[1:]:
            matches.intersection_update(members)
            if not matches:
                break
        return sorted(matches)

index = SearchIndex()
index.put(7, "reset password")
index.put(9, "reset token")
print("before:", index.search("RESET password"))
index.put(7, "rotate token")
print("old term:", index.search("password"))
print("new term:", index.search("token"))
index.delete(9)
print("after delete:", index.search("token"))
print("text:", index.documents[7])
print("empty:", index.search(" "))
