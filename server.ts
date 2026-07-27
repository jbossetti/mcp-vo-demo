import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type {
  CallToolResult,
  ReadResourceResult
} from "@modelcontextprotocol/sdk/types.js";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  AGENCY_NAME,
  buildPayment,
  DESTINATIONS,
  MAX_TRAVELERS,
  PAYMENT_DATA_MARKER,
  SEARCH_DATA_MARKER,
  searchPackages
} from "./src/catalog.js";

const DIST_DIR = import.meta.filename.endsWith(".ts")
  ? path.join(import.meta.dirname, "dist")
  : import.meta.dirname;

const RESOURCE_URI = "ui://vo-viajes/paquetes.html";

const formatMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

const PackageSchema = z.object({
  id: z.string(),
  title: z.string(),
  destination: z.string(),
  country: z.string(),
  hotel: z.string(),
  stars: z.number(),
  nights: z.number(),
  departure: z.string(),
  includes: z.array(z.string()),
  pricePerPerson: z.number(),
  rating: z.number(),
  reviews: z.number(),
  badge: z.string(),
  scene: z.enum(["mountain", "beach", "city"]),
  variant: z.number()
});

const SearchOutputSchema = z.object({
  agency: z.string(),
  currency: z.literal("ARS"),
  demoMode: z.boolean(),
  query: z.string(),
  destination: z
    .object({ name: z.string(), country: z.string(), tagline: z.string() })
    .nullable(),
  packages: z.array(PackageSchema),
  availableDestinations: z.array(z.string())
});

const PaymentOutputSchema = z.object({
  orderId: z.string(),
  packageId: z.string(),
  packageTitle: z.string(),
  destination: z.string(),
  hotel: z.string(),
  nights: z.number(),
  departure: z.string(),
  travelers: z.number(),
  currency: z.literal("ARS"),
  pricePerPerson: z.number(),
  subtotal: z.number(),
  taxes: z.number(),
  total: z.number(),
  status: z.literal("pago_realizado"),
  message: z.string()
});

function searchResult(destino: string): CallToolResult {
  const structuredContent = searchPackages(destino);
  const { destination, packages } = structuredContent;

  const summary = destination
    ? `Encontré ${packages.length} paquetes a ${destination.name}, ${destination.country} — desde ${formatMoney.format(
        Math.min(...packages.map((pkg) => pkg.pricePerPerson))
      )} por persona. Se abrió un carrusel interactivo para explorarlos y reservar con pago simulado.`
    : `No encontré paquetes para «${destino}». Destinos disponibles: ${DESTINATIONS.map(
        (item) => item.name
      ).join(", ")}. El usuario también puede elegir un destino desde la interfaz que se abrió.`;

  return {
    content: [
      {
        type: "text",
        text: [summary, `${SEARCH_DATA_MARKER}${JSON.stringify(structuredContent)}`].join("\n")
      }
    ],
    structuredContent
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "VO Viajes MCP App",
    version: "1.1.0"
  });

  registerAppTool(
    server,
    "buscar-paquetes",
    {
      title: "Buscar paquetes de viaje",
      description:
        "Busca paquetes de viaje de VO Viajes hacia un destino y abre un carrusel interactivo de tarjetas para explorarlos y reservar con pago simulado. Destinos disponibles en la demo: Bariloche, Cancún y París. Usá este tool cuando el usuario quiera ver, buscar o reservar paquetes de viaje.",
      inputSchema: {
        destino: z
          .string()
          .min(1)
          .describe("Destino pedido por el usuario, por ejemplo: Bariloche, Cancún o París.")
      },
      outputSchema: SearchOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: RESOURCE_URI
        }
      }
    },
    async ({ destino }): Promise<CallToolResult> => searchResult(destino)
  );

  registerAppTool(
    server,
    "pagar-paquete-demo",
    {
      title: "Pagar paquete (demo)",
      description:
        "Valida un paquete y la cantidad de viajeros, calcula el total en el servidor y confirma un pago de demostración.",
      inputSchema: {
        packageId: z.string().min(1),
        travelers: z.number().int().min(1).max(MAX_TRAVELERS)
      },
      outputSchema: PaymentOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: RESOURCE_URI,
          visibility: ["app"]
        }
      }
    },
    async ({ packageId, travelers }): Promise<CallToolResult> => {
      const orderId = `VO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const structuredContent = buildPayment(packageId, travelers, orderId);

      if (!structuredContent) {
        return {
          isError: true,
          content: [{ type: "text", text: "El paquete seleccionado no existe." }]
        };
      }

      return {
        content: [
          {
            type: "text",
            text: [
              `Pago realizado (demo). Orden ${structuredContent.orderId}: ${structuredContent.packageTitle}, ${structuredContent.destination}, ${travelers} viajero(s), total ${formatMoney.format(structuredContent.total)}. No se procesó dinero real.`,
              `${PAYMENT_DATA_MARKER}${JSON.stringify(structuredContent)}`
            ].join("\n")
          }
        ],
        structuredContent
      };
    }
  );

  registerAppResource(
    server,
    RESOURCE_URI,
    RESOURCE_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: `Interfaz interactiva de paquetes de viaje de ${AGENCY_NAME}`
    },
    async (): Promise<ReadResourceResult> => {
      const html = await fs.readFile(
        path.join(DIST_DIR, "mcp-app.html"),
        "utf-8"
      );

      return {
        contents: [
          {
            uri: RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html
          }
        ]
      };
    }
  );

  return server;
}
