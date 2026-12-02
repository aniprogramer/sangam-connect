import express, { Router } from "express";
import httpStatus from "http-status";
import mongoose from "mongoose";
import Redis from "ioredis";
import config from "../config/index.js";

const router = Router();

/**
 * Liveness probe - Lightweight check confirming the process is alive.
 */
router.get("/health", (req, res) => {
  return res.status(httpStatus.OK).json({ status: "ok", ts: Date.now() });
});

const MAX_PROBE_BYTES = 256 * 1024;
const PROBE_PAYLOAD = Buffer.alloc(MAX_PROBE_BYTES, 0x61);

/**
 * Network probe - the client times these to measure real download and upload throughput.
 * GET returns ?bytes=N of filler (capped); POST swallows an octet-stream body (capped).
 */
router.get("/health/probe", (req, res) => {
  const requested = Number.parseInt(req.query.bytes, 10);
  const bytes = Number.isFinite(requested) ? Math.min(Math.max(requested, 0), MAX_PROBE_BYTES) : 0;
  res.set({ "Cache-Control": "no-store", "Content-Type": "application/octet-stream" });
  return res.status(httpStatus.OK).send(PROBE_PAYLOAD.subarray(0, bytes));
});

router.post(
  "/health/probe",
  express.raw({ type: "application/octet-stream", limit: MAX_PROBE_BYTES }),
  (req, res) => {
    res.set("Cache-Control", "no-store");
    return res.status(httpStatus.OK).json({ received: Buffer.isBuffer(req.body) ? req.body.length : 0 });
  }
);

/**
 * Readiness probe - Deep check confirming external dependencies (MongoDB, Redis, LiveKit).
 */
router.get("/ready", async (req, res) => {
  const checks = {
    mongodb: false,
    redis: "skipped",
    livekit: "skipped",
  };

  let allReady = true;

  // MongoDB check
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      checks.mongodb = true;
    } else {
      allReady = false;
    }
  } catch (_) {
    allReady = false;
  }

  // Redis check (if configured)
  if (config.REDIS_URL) {
    try {
      const redis = new Redis(config.REDIS_URL, {
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        lazyConnect: true,
      });
      await redis.connect();
      await redis.ping();
      await redis.quit();
      checks.redis = true;
    } catch (_) {
      checks.redis = false;
      allReady = false;
    }
  }

  // LiveKit server check (if configured)
  if (config.LIVEKIT_URL) {
    try {
      const httpUrl = config.LIVEKIT_URL.replace(/^wss?:\/\//, "http://");
      const resp = await fetch(httpUrl, {
        method: "GET",
        signal: AbortSignal.timeout(1500),
      });
      checks.livekit = resp.status < 500;
    } catch (_) {
      checks.livekit = false;
      if (config.NODE_ENV === "production") {
        allReady = false;
      }
    }
  }

  if (!allReady) {
    return res.status(httpStatus.SERVICE_UNAVAILABLE).json({
      status: "unavailable",
      checks,
    });
  }

  return res.status(httpStatus.OK).json({
    status: "ready",
    ts: Date.now(),
    checks,
  });
});

export default router;
