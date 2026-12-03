FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_BASE=https://api-info.xyz/api
ENV VITE_API_BASE=$VITE_API_BASE
RUN npm run build
FROM nginx:1.28-alpine
ARG NGINX_CONF=nginx.dokploy.conf
COPY ${NGINX_CONF} /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
