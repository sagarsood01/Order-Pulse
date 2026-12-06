import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND_URL =
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5001/api";

type RouteContext = {
  params: Promise<{
    path: string[];
  }>;
};

async function handleProxy(request: Request, context: RouteContext) {
  try {
    const { path } = await context.params;
    const pathString = Array.isArray(path) ? path.join("/") : path;
    const url = new URL(request.url);
    const search = url.search;
    const targetUrl = `${BACKEND_URL}/${pathString}${search}`;

    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers["Content-Type"] = contentType;
    }

    let body: string | undefined = undefined;
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      try {
        const text = await request.text();
        if (text) {
          body = text;
        }
      } catch {
        // No body provided
      }
    }

    const backendRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });

    const data = await backendRes.json().catch(() => ({}));

    return NextResponse.json(data, {
      status: backendRes.status,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "PROXY_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Unable to connect to backend API service",
        },
      },
      { status: 502 }
    );
  }
}

export async function GET(request: Request, context: RouteContext) {
  return handleProxy(request, context);
}

export async function POST(request: Request, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PUT(request: Request, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleProxy(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return handleProxy(request, context);
}
