const express = require("express");
const {
  prepararAreaReservas,
  validarReserva,
} = require("../middleware/reservas");

function crearRouterReservas(controladorReservas) {
  const router = express.Router();
  router.use(prepararAreaReservas);
  router.get("/", controladorReservas.listar);
  router.get("/nueva", controladorReservas.mostrarFormulario);
  router.post("/", validarReserva, controladorReservas.crear);
  router.get("/:id", controladorReservas.mostrarDetalle);
  router.get("/:id/editar", controladorReservas.mostrarEdicion);
  router.post("/:id/editar", controladorReservas.guardarEdicion);
  router.get("/:id/estado", controladorReservas.mostrarCambioEstado);
  router.post("/:id/estado", controladorReservas.guardarCambioEstado);
  router.get("/:id/eliminar", controladorReservas.mostrarConfirmarEliminacion);
  router.post("/:id/eliminar", controladorReservas.eliminar);
  return router;
}

module.exports = { crearRouterReservas };
