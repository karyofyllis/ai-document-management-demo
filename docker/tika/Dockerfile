# Tika with Greek OCR (the -full image ships eng/deu/fra/ita/jpn/spa only).
# Pinned: the JSON config format changes between 4.x minors.
FROM apache/tika:4.2.0-full

USER root
RUN apt-get update \
  && apt-get install -y --no-install-recommends tesseract-ocr-ell \
  && rm -rf /var/lib/apt/lists/*
USER 35002:35002

COPY tika-config.json /tika-config.json
CMD ["-c", "/tika-config.json"]
