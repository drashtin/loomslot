import express from "express";
export const apiPolicy: express.RequestHandler = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method === "POST" && !req.is("application/json"))
    return res.sendStatus(415);
  next();
};
export const errors: express.ErrorRequestHandler = (err, req, res, next) => {
  res.sendStatus(err.code === 11000 ? 409 : err.status || 500);
};
