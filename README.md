# Smart Campus Service Request System

A modern, microservices-based service request system designed for a smart campus environment. This system allows users to submit requests, staff to manage assignments, and notifications to be sent across the campus.

## 🚀 Architecture Overview

The project is built using a microservices architecture, ensuring scalability and separation of concerns.

- **API Gateway**: The central entry point for all client requests, routing them to the appropriate services.
- **User Service**: Manages user authentication, profiles, and roles.
- **Ticket Service**: Handles the creation, tracking, and management of service requests.
- **Staff Service**: Manages staff assignments and performance tracking.
- **Notification Service**: Sends real-time alerts and updates to users via multiple channels.
- **Frontend**: A vibrant, React-powered dashboard with a playful UI for an enhanced user experience.

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js, MongoDB (Mongoose)
- **Frontend**: React, Vite, Tailwind CSS, Framer Motion
- **API Documentation**: Swagger/OpenAPI
- **Orchestration**: Concurrently (for local development)

## 📦 Getting Started

### Prerequisites

- Node.js (v14+)
- MongoDB (running locally or a cloud instance)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/GnanasampanthanThivakar/mtit.git
   cd mtitassign
   ```

2. Install dependencies for all services:
   ```bash
   npm run install:all
   ```

### Running the System

To start all services and the frontend simultaneously, run:
```bash
npm run start:all
```

## 📁 Project Structure

```text
mtitassign/
├── api-gateway/           # Central gateway service
├── frontend/               # React-based user interface
├── notification-service/   # Real-time notification logic
├── staff-service/          # Staff and assignment management
├── ticket-service/         # Service request/ticket logic
├── user-service/           # User authentication and profiles
└── package.json            # Root configuration and scripts
```

## 📄 License

This project is for academic/internal use.
