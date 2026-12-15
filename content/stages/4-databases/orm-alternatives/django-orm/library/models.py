from typing import TYPE_CHECKING

from django.db import models


class Author(models.Model):
    name = models.CharField(max_length=80)

    if TYPE_CHECKING:
        books: models.Manager["Book"]


class Book(models.Model):
    title = models.CharField(max_length=100)
    author = models.ForeignKey(Author, related_name="books", on_delete=models.CASCADE)
    published = models.BooleanField(default=False)
    stock = models.PositiveIntegerField(default=0)
    target_stock = models.PositiveIntegerField(default=3)
    views = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["id"]
