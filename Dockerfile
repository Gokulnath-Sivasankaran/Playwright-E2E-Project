# Use Microsoft's Node.js image as base image
FROM node:20-bookworm

# Set the working directory for the app
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Install Playwright and its dependencies
RUN npx playwright install --with-deps

# Copy the entire project to the app directory
COPY . .

# Expose a port if needed (optional, for local development)
EXPOSE 3000

# Default command to run tests
CMD ["npx", "playwright", "test"]
