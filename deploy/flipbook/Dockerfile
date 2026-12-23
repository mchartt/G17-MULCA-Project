# The documentation as a book you can leaf through (documentation/reader),
# served by nginx as static files. Built by GitHub Actions
# (.github/workflows/flipbook.yml), because Render's own build minutes run out.
#
#   docker build -f deploy/flipbook/Dockerfile -t flipbook .
#   docker run --rm -p 8080:10000 flipbook   # http://127.0.0.1:8080
FROM node:22-slim AS reader
RUN apt-get update \
    && apt-get install -y --no-install-recommends poppler-utils \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /documentation/reader
COPY documentation/reader/package.json documentation/reader/package-lock.json ./
RUN npm ci --no-audit --no-fund
# The reader copies the PDF and the brand images from its sibling folders.
COPY documentation/assets/brand /documentation/assets/brand
COPY documentation/output /documentation/output
COPY documentation/reader ./
# The closed book of the opening animation wears the first page of the PDF.
RUN npm run build \
    && pdftoppm -png -r 200 -f 1 -l 1 -singlefile dist/book.pdf dist/brand/cover

FROM nginxinc/nginx-unprivileged:1.30-alpine
# Render sets PORT. The base image writes it into the template at start-up;
# the filter keeps nginx's own $variables as they are.
ENV PORT=10000 NGINX_ENVSUBST_FILTER=^PORT$
COPY deploy/flipbook/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=reader /documentation/reader/dist /usr/share/nginx/html
EXPOSE 10000
