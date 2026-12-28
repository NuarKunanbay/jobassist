FROM node:26-slim
WORKDIR /app
COPY . .
RUN mkdir -p /data && chown node:node /data
USER node
ENV DB_PATH=/data/jobassist.db BACKUP_DIR=/data
CMD ["node", "server.js"]
