"""Explicit, small starting configuration for the ASGI laboratory app."""

bind = "127.0.0.1:8000"
workers = 2
worker_class = "uvicorn_worker.UvicornWorker"
preload_app = False
reload = False
timeout = 30
graceful_timeout = 30
accesslog = "-"
errorlog = "-"
control_socket_disable = True
