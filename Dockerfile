FROM node:22-slim
WORKDIR /app
COPY . .
ENV DB_PATH=/data/jobassist.db
CMD ["node", "server.js"]
