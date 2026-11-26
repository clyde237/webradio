FROM debian:bookworm-slim

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends liquidsoap ffmpeg && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /var/lib/webradio/audio /etc/liquidsoap && \
    chown -R liquidsoap:liquidsoap /var/lib/webradio

COPY radio.liq /etc/liquidsoap/radio.liq

EXPOSE 8005

USER liquidsoap

CMD ["liquidsoap", "/etc/liquidsoap/radio.liq"]
