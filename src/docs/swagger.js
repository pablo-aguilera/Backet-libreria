import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Library API",
    version: "1.1.0",
    description: "API Gestión de Biblioteca (Auth, Books, Loans, Users, Admin reports)",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      // ==== Schemas base ====
      ApiError: {
        type: "object",
        properties: {
          error: { type: "string", example: "Mensaje de error" },
          details: { type: "array", items: { type: "object" } },
        },
      },
      User: {
        type: "object",
        properties: {
          id: { type: "string", example: "665e9a0b9de4e7a7d4a2f001" },
          name: { type: "string", example: "Admin" },
          email: { type: "string", example: "admin@demo.com" },
          role: { type: "string", enum: ["admin", "student"], example: "admin" },
        },
      },
      Book: {
        type: "object",
        properties: {
          _id: { type: "string", example: "665e9b2f9de4e7a7d4a2f010" },
          title: { type: "string", example: "El Principito" },
          author: { type: "string", example: "Saint-Exupéry" },
          isbn: { type: "string", example: "978-0156013987" },
          year: { type: "integer", example: 1943 },
          copies: { type: "integer", example: 3 },
          available: { type: "integer", example: 3 },
          createdBy: { type: "string", example: "665e9a0b9de4e7a7d4a2f001" },
          updatedBy: { type: "string", example: "665e9a0b9de4e7a7d4a2f001" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Loan: {
        type: "object",
        properties: {
          _id: { type: "string", example: "665ea1a79de4e7a7d4a2f099" },
          user: { $ref: "#/components/schemas/User" },
          book: { $ref: "#/components/schemas/Book" },
          status: { type: "string", enum: ["active", "returned"], example: "active" },
          startDate: { type: "string", format: "date-time" },
          returnDate: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      PaginatedBooks: {
        type: "object",
        properties: {
          items: { type: "array", items: { $ref: "#/components/schemas/Book" } },
          total: { type: "integer", example: 42 },
          page: { type: "integer", example: 1 },
          pages: { type: "integer", example: 4 },
        },
      },
      LoginResponse: {
        type: "object",
        properties: {
          token: { type: "string", example: "JWT_TOKEN" },
          user: { $ref: "#/components/schemas/User" },
        },
      },
      CreateLoanBody: {
        type: "object",
        required: ["userId", "bookId"],
        properties: {
          userId: { type: "string", example: "665e9a0b9de4e7a7d4a2f001" },
          bookId: { type: "string", example: "665e9b2f9de4e7a7d4a2f010" },
        },
      },
      AdminTopActiveBooksItem: {
        type: "object",
        properties: {
          bookId: { type: "string" },
          title: { type: "string" },
          activos: { type: "integer" },
        },
      },
      AdminLoansSummaryItem: {
        type: "object",
        properties: {
          userId: { type: "string" },
          status: { type: "string", enum: ["active", "returned"] },
          count: { type: "integer" },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    // ==== Health ====
    "/": {
      get: {
        tags: ["Health"],
        summary: "Healthcheck",
        responses: {
          "200": { description: "OK" },
        },
        security: [], // público
      },
    },

    // ==== Auth ====
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Iniciar sesión",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { email: "admin@demo.com", password: "123456" },
            },
          },
        },
        responses: {
          "200": {
            description: "Login OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/LoginResponse" } } },
          },
          "400": { description: "Credenciales inválidas", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          "429": { description: "Rate limit" },
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Registrar usuario (admin crea estudiantes desde UI, o público si así lo definiste)",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { name: "Estu", email: "estu@demo.com", password: "123456", role: "student" },
            },
          },
        },
        responses: { "200": { description: "OK" }, "400": { description: "Datos inválidos" } },
      },
    },

    // ==== Books ====
    "/books": {
      get: {
        tags: ["Books"],
        summary: "Listar/buscar libros (público)",
        security: [],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" }, example: "Principito" },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 }, example: 1 },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 }, example: 12 },
        ],
        responses: {
          "200": {
            description: "Listado paginado",
            content: { "application/json": { schema: { $ref: "#/components/schemas/PaginatedBooks" } } },
          },
        },
      },
      post: {
        tags: ["Books"],
        summary: "Crear libro (admin)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Book" },
              example: { title: "1984", author: "G. Orwell", year: 1949, copies: 2, available: 2 },
            },
          },
        },
        responses: {
          "200": { description: "Creado" },
          "401": { description: "No token" },
          "403": { description: "Forbidden" },
          "400": { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
        },
      },
    },
    "/books/{id}": {
      put: {
        tags: ["Books"],
        summary: "Actualizar libro (admin)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { title: "1984 (ed. revisada)", copies: 3, available: 3 },
            },
          },
        },
        responses: {
          "200": { description: "OK" },
          "404": { description: "Libro no existe" },
          "400": { description: "Validation error" },
        },
      },
      delete: {
        tags: ["Books"],
        summary: "Eliminar libro (admin)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Eliminado" },
          "404": { description: "Libro no existe" },
        },
      },
    },

    // ==== Loans ====
    "/loans": {
      get: {
        tags: ["Loans"],
        summary: "Listar préstamos (admin ve todos, student ve los suyos)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Listado" } },
      },
      post: {
        tags: ["Loans"],
        summary: "Crear préstamo (admin)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateLoanBody" } } },
        },
        responses: {
          "200": { description: "OK" },
          "400": {
            description: "No disponible / Duplicado activo / Validation error",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
          },
          "401": { description: "No token" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/loans/{id}/return": {
      post: {
        tags: ["Loans"],
        summary: "Devolver préstamo (admin)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Devuelto" },
          "400": { description: "Ya devuelto / Validation error" },
          "404": { description: "Préstamo no encontrado" },
        },
      },
    },

    // ==== Admin reports ====
    "/admin/top-active-books": {
      get: {
        tags: ["Admin"],
        summary: "Top libros con préstamos activos",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Listado (Top 10)",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/AdminTopActiveBooksItem" } },
              },
            },
          },
          "401": { description: "No token" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/admin/loans-summary": {
      get: {
        tags: ["Admin"],
        summary: "Resumen de préstamos por usuario/estado",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Resumen",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/AdminLoansSummaryItem" } },
              },
            },
          },
          "401": { description: "No token" },
          "403": { description: "Forbidden" },
        },
      },
    },
  },
};

const options = { definition: spec, apis: [] };
export const swaggerSpec = swaggerJsdoc(options);
export { swaggerUi };
