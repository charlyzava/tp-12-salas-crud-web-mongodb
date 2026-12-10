function crearManejadorErrores({ vistaFormulario, tituloFormulario }) {
  return function manejarErrores(err, req, res, next) {
    console.error("Error en la aplicación:", err);

    // Determinar el código HTTP
    let estado = 500;

    if (err.name === "ValidationError" || err.name === "CastError") {
      estado = 400;
    }

    // Recuperar los datos del formulario de edición
    if (req.method === "POST" && res.locals.formularioEdicion) {
      const formulario = res.locals.formularioEdicion;

      return res.status(estado).render("reservas/editar", {
        titulo: "Editar reserva",
        error:
          estado === 400
            ? "Los datos ingresados no son válidos. Revisá el formulario."
            : "No se pudieron guardar los cambios. Intentá nuevamente.",

        id: formulario.id,
        valores: formulario.valores,

        // Mantener las opciones de los selectores
        salasPermitidas: res.locals.salasPermitidas || [
          "Sala Norte",
          "Sala Sur",
          "Sala Multimedia",
        ],

        turnosPermitidos: res.locals.turnosPermitidos || [
          "Mañana",
          "Tarde",
          "Noche",
        ],
        estadosPermitidos: res.locals.estadosPermitidos || [
          "Pendiente",
          "Confirmada",
          "Rechazada",
        ],
      });
    }

    // Respuesta para solicitudes API
    if (req.originalUrl.startsWith("/api")) {
      return res.status(estado).json({
        error: "Ocurrió un error al procesar la solicitud.",
        detalle: err.message,
      });
    }

    // Error general
    res.status(estado).render("no-encontrado", {
      titulo: "Error",
      mensaje: "Ocurrió un error en el servidor.",
    });
  };
}

module.exports = { crearManejadorErrores };
