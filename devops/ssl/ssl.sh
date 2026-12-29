#!/bin/sh
set -e

SSL_DIR="/etc/nginx/ssl"

if ! command -v openssl >/dev/null 2>&1; then
    apk add --no-cache openssl
fi

if [ ! -s "$SSL_DIR/nginx.crt" ] || [ ! -s "$SSL_DIR/nginx.key" ]; then
    echo "Generating SSL certificate..."

    umask 077

    openssl req -x509 -nodes -days 365 \
        -newkey rsa:2048 \
        -keyout "$SSL_DIR/nginx.key" \
        -out "$SSL_DIR/nginx.crt" \
        -subj "/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
else
    echo "SSL certificate already exists."
fi