FROM node:22-slim
WORKDIR /app
COPY . .
RUN mkdir -p /data
ENV DB_PATH=/data/jobassist.db
CMD ["node", "server.js"]
