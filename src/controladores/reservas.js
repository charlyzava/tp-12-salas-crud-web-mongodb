const {
  salasPermitidas,
  turnosPermitidos,
  estadosPermitidos,
} = require("../modelos/reserva");

function crearControladorReservas(servicio) {
  function noEncontrado(res, mensaje) {
    return res.status(404).render("no-encontrado", {
      titulo: "Reserva no encontrada",
      mensaje,
    });
  }

  async function listar(req, res) {
    const reservas = await servicio.listar();
    return res.render("reservas/lista", {
      titulo: "Reservas de Salas",
      reservas,
    });
  }

  function mostrarFormulario(req, res) {
    return res.render("reservas/nueva", {
      titulo: "Nueva reserva",
      errores: [],
      valores: {},
      salasPermitidas,
      turnosPermitidos,
      estadosPermitidos,
    });
  }

  async function mostrarDetalle(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(res, "No existe una reserva con ese identificador.");
    }
    return res.render("reservas/detalle", {
      titulo: `Reserva ${reserva.id}`,
      reserva,
    });
  }

  async function crear(req, res) {
    await servicio.crear(req.reservaValidada);
    return res.redirect("/reservas");
  }

  async function mostrarEdicion(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(res, "No existe la reserva que querés editar.");
    }

    return res.render("reservas/editar", {
      titulo: "Editar reserva",
      error: null,
      id: reserva.id,
      valores: { ...reserva },
      salasPermitidas,
      turnosPermitidos,
      estadosPermitidos,
    });
  }

  async function guardarEdicion(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(
        res,
        "La reserva ya no existe. No se guardaron cambios.",
      );
    }

    const datos = req.body ?? {};
    const permitidos = [
      "estudiante",
      "email",
      "fecha",
      "sala",
      "turno",
      "personas",
      "estado",
    ];
    const valores = Object.fromEntries(
      permitidos.map((campo) => [
        campo,
        typeof datos[campo] === "string" ? datos[campo].trim() : "",
      ]),
    );
    const personas = valores.personas === "" ? NaN : Number(valores.personas);
    const fechaValida =
      /^\d{4}-\d{2}-\d{2}$/.test(valores.fecha) &&
      !Number.isNaN(new Date(`${valores.fecha}T00:00:00.000Z`).getTime()) &&
      new Date(`${valores.fecha}T00:00:00.000Z`).toISOString().slice(0, 10) ===
        valores.fecha;
    const camposExtra = Object.keys(datos).some(
      (campo) => !permitidos.includes(campo),
    );
    const emailValido = /^[^\s@]+@[^\s@]+$/.test(valores.email);
    const datosValidos =
      !camposExtra &&
      Boolean(valores.estudiante) &&
      emailValido &&
      fechaValida &&
      salasPermitidas.includes(valores.sala) &&
      turnosPermitidos.includes(valores.turno) &&
      Number.isInteger(personas) &&
      personas >= 1 &&
      personas <= 6 &&
      estadosPermitidos.includes(valores.estado);

    if (!datosValidos) {
      return res.status(400).render("reservas/editar", {
        titulo: "Editar reserva",
        error:
          "Revisá los datos: completá los campos, ingresá un email válido, una fecha válida y entre 1 y 6 personas.",
        id: reserva.id,
        valores,
        salasPermitidas,
        turnosPermitidos,
        estadosPermitidos,
      });
    }

    const datosEdicion = {
      estudiante: valores.estudiante,
      email: valores.email,
      fecha: valores.fecha,
      sala: valores.sala,
      turno: valores.turno,
      personas,
      estado: valores.estado,
    };

    // Contexto para recuperar el formulario si MongoDB rechaza la escritura.
    res.locals.formularioEdicion = {
      id: reserva.id,
      valores: { ...datosEdicion, fecha: valores.fecha },
    };

    const actualizado = await servicio.reemplazar(reserva.id, datosEdicion);
    if (!actualizado) {
      return noEncontrado(
        res,
        "La reserva ya no existe. No se guardaron cambios.",
      );
    }

    return res.redirect(303, `/reservas/${actualizado.id}`);
  }

  async function mostrarCambioEstado(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(
        res,
        "No existe la reserva cuyo estado querés cambiar.",
      );
    }

    return res.render("reservas/estado", {
      titulo: "Cambiar estado",
      error: null,
      id: reserva.id,
      valores: { estado: reserva.estado },
      estadosPermitidos,
    });
  }

  async function guardarCambioEstado(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(
        res,
        "La reserva ya no existe. No se guardaron cambios.",
      );
    }

    const datos = req.body ?? {};
    const valores = {
      estado: typeof datos.estado === "string" ? datos.estado.trim() : "",
    };
    // Un campo repetido llega como arreglo: no es texto y se rechaza.
    const entradaValida =
      Object.keys(datos).length === 1 &&
      estadosPermitidos.includes(valores.estado);

    if (!entradaValida) {
      return res.status(400).render("reservas/estado", {
        titulo: "Cambiar estado",
        error: "Enviá únicamente estado con el valor pendiente o confirmada.",
        id: reserva.id,
        valores,
        estadosPermitidos,
      });
    }

    // Si el esquema rechaza la escritura, el manejador vuelve a esta vista.
    res.locals.formularioEstado = { id: reserva.id, valores };

    const actualizado = await servicio.actualizar(reserva.id, {
      estado: valores.estado,
    });
    if (!actualizado) {
      return noEncontrado(
        res,
        "La reserva desapareció antes de guardar. No se recreó.",
      );
    }

    return res.redirect(303, `/reservas/${actualizado.id}`);
  }

  async function mostrarConfirmarEliminacion(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(res, "No existe la reserva que querés eliminar.");
    }

    return res.render("reservas/eliminar", {
      titulo: "Confirmar eliminación",
      reserva,
      error: null,
    });
  }

  async function eliminar(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return noEncontrado(res, "La reserva ya no existe. No se eliminó nada.");
    }

    const datos = req.body ?? {};
    const confirmacionValida =
      Object.keys(datos).length === 1 && datos.confirmar === "si";

    if (!confirmacionValida) {
      return res.status(400).render("reservas/eliminar", {
        titulo: "Confirmar eliminación",
        error:
          "La eliminación requiere un único campo confirmar con el valor textual si.",
        reserva,
      });
    }

    const eliminado = await servicio.eliminar(reserva.id);
    if (!eliminado) {
      return noEncontrado(
        res,
        "La reserva desapareció antes de eliminarla. No se recreó.",
      );
    }

    return res.redirect(303, "/reservas");
  }

  async function consultarApi(req, res) {
    const permitidos = ["sala", "orden", "pagina", "limite"];
    for (const campo of Object.keys(req.query)) {
      if (!permitidos.includes(campo)) {
        return res
          .status(400)
          .json({ error: `Parámetro no permitido: ${campo}.` });
      }
      if (Array.isArray(req.query[campo])) {
        return res
          .status(400)
          .json({ error: `El parámetro ${campo} no puede repetirse.` });
      }
    }

    const { sala, orden, pagina, limite } = req.query;
    if (sala !== undefined && (typeof sala !== "string" || !sala.trim())) {
      return res.status(400).json({
        error: "El parámetro sala debe contener un único texto no vacío.",
      });
    }

    const ordenPermitido = ["estudiante", "personas-asc", "personas-desc"];
    if (orden !== undefined && !ordenPermitido.includes(orden)) {
      return res.status(400).json({ error: "Orden no permitido." });
    }

    function validarEntero(valor, predeterminado, maximo) {
      if (valor === undefined) return predeterminado;
      if (typeof valor !== "string" || !/^\d+$/.test(valor)) return null;
      const numero = Number(valor);
      return Number.isSafeInteger(numero) && numero >= 1 && numero <= maximo
        ? numero
        : null;
    }

    const numeroPagina = validarEntero(pagina, 1, 1000);
    if (numeroPagina === null) {
      return res
        .status(400)
        .json({ error: "pagina debe ser un entero entre 1 y 1000." });
    }
    const cantidad = validarEntero(limite, 2, 20);
    if (cantidad === null) {
      return res
        .status(400)
        .json({ error: "limite debe ser un entero entre 1 y 20." });
    }

    const resultado = await servicio.consultar({
      sala,
      orden: orden ?? "estudiante",
      pagina: numeroPagina,
      limite: cantidad,
    });
    return res.json(resultado);
  }

  // GET /api/reservas y su alias /api/reservas/consultar comparten el mismo
  // contrato paginado heredado del TP 10.
  async function listarApi(req, res) {
    return consultarApi(req, res);
  }

  async function estadoApi(req, res) {
    const total = await servicio.contar();
    return res.json({
      estado: "ok",
      baseDatos: "conectada",
      totalReservas: total,
    });
  }

  async function obtenerApi(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return res.status(404).json({ error: "Reserva no encontrada." });
    }
    return res.json(reserva);
  }

  async function crearApi(req, res) {
    const reserva = await servicio.crear(req.reservaValidada);
    return res
      .location(`/api/reservas/${reserva.id}`)
      .status(201)
      .json(reserva);
  }

  async function eliminarApi(req, res) {
    const eliminado = await servicio.eliminar(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    return res.status(204).end();
  }

  async function reemplazarApi(req, res) {
    const reserva = await servicio.reemplazar(
      req.params.id,
      req.cambiosValidos,
    );
    if (!reserva) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    return res.json(reserva);
  }

  async function actualizarApi(req, res) {
    const reserva = await servicio.actualizar(
      req.params.id,
      req.cambiosValidos,
    );
    if (!reserva) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    return res.json(reserva);
  }

  return {
    listar,
    mostrarFormulario,
    mostrarDetalle,
    crear,
    mostrarEdicion,
    guardarEdicion,
    mostrarCambioEstado,
    guardarCambioEstado,
    mostrarConfirmarEliminacion,
    eliminar,
    listarApi,
    consultarApi,
    estadoApi,
    obtenerApi,
    crearApi,
    eliminarApi,
    reemplazarApi,
    actualizarApi,
  };
}

module.exports = { crearControladorReservas };
