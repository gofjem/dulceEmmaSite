import { getSupabase } from '../_lib/supabase.js'
import { requireAdmin } from '../_lib/auth.js'

function generarNumeroPedido() {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const seq = String(Math.floor(Math.random() * 9000) + 1000)
  return `PE-${yy}${mm}-${seq}`
}

const trim = (s, max) => typeof s === 'string' ? s.trim().slice(0, max) : null

// ponytail: mirrors COMBOS_GALLETAS in src/data/productos.js
const COMBO_PRECIOS = { 'combo-clasicas': 6500, 'combo-premium': 7500, 'combo-mix': 7000 }

export default async function handler(req, res) {
  const supabase = getSupabase()

  if (req.method === 'POST') {
    const { cliente, direccion, productos, fechaEntrega, metodoPago, mensaje } = req.body

    // Fix 1: trim + longitud máxima en texto libre
    const clienteValidado = {
      nombre:   trim(cliente?.nombre,   100),
      apellido: trim(cliente?.apellido, 100),
      telefono: trim(cliente?.telefono,  20),
      correo:   trim(cliente?.correo,   100),
    }
    const direccionValidada = {
      calle:       trim(direccion?.calle,       100),
      numero:      trim(direccion?.numero,       20),
      comuna:      trim(direccion?.comuna,      100),
      ciudad:      trim(direccion?.ciudad,      100),
      referencias: trim(direccion?.referencias, 300),
    }
    const mensajeValidado = trim(mensaje, 500)

    // Fix 2: recalcular total en servidor — validar precios contra BD
    const [{ data: dbProductos }, { data: dbPromos }] = await Promise.all([
      supabase.from('productos').select('id, precio, variaciones').eq('activo', true),
      supabase.from('promociones').select('id, precio').eq('activo', true),
    ])
    const productMap = Object.fromEntries((dbProductos ?? []).map(p => [p.id, p]))
    const promoMap   = Object.fromEntries((dbPromos   ?? []).map(p => [p.id, p]))

    // Fix 4: rechazar pedidos con productoId inactivo o inexistente
    for (const item of (productos ?? [])) {
      if (item.productoId != null && !productMap[item.productoId]) {
        return res.status(400).json({ success: false, error: 'Producto no disponible' })
      }
    }

    const productosValidados = (productos ?? []).map(item => {
      if (item.comboId)     return { ...item, precioUnitario: COMBO_PRECIOS[item.comboId] ?? 0 }
      if (item.promocionId) return { ...item, precioUnitario: promoMap[item.promocionId]?.precio ?? 0 }
      if (!item.productoId) return { ...item, precioUnitario: 0 }
      const dbP = productMap[item.productoId]
      // Fix 1: usar primer precio no-null como fallback (evita $0 en productos sin precio base)
      const preciosValidos = [dbP.precio, ...(dbP.variaciones?.map(v => v.precio) ?? [])]
      const precioFallback = preciosValidos.find(p => p != null) ?? 0
      const precioUnitario = preciosValidos.includes(item.precioUnitario) ? item.precioUnitario : precioFallback
      return { ...item, precioUnitario }
    })
    // Fix 3: clamp cantidad a ≥ 1 para evitar totales negativos
    const totalCalculado = productosValidados.reduce(
      (sum, l) => sum + (l.precioUnitario ?? 0) * Math.max(1, Number(l.cantidad) || 1),
      0
    )

    const { data, error } = await supabase
      .from('pedidos')
      .insert({
        numero_pedido:        generarNumeroPedido(),
        cliente_nombre:       clienteValidado.nombre,
        cliente_apellido:     clienteValidado.apellido,
        cliente_telefono:     clienteValidado.telefono,
        cliente_correo:       clienteValidado.correo,
        direccion_calle:      direccionValidada.calle,
        direccion_numero:     direccionValidada.numero,
        direccion_comuna:     direccionValidada.comuna,
        direccion_ciudad:     direccionValidada.ciudad,
        direccion_referencias: direccionValidada.referencias || null,
        productos:     productosValidados,
        total:         totalCalculado,
        fecha_entrega: fechaEntrega,
        metodo_pago:   metodoPago,
        mensaje:       mensajeValidado || null,
        estado:        'Pendiente',
      })
      .select('id, numero_pedido')
      .single()

    if (error) return res.status(500).json({ success: false, error: error.message })
    return res.status(201).json({ success: true, numeroPedido: data.numero_pedido, id: data.id })
  }

  if (req.method === 'GET') {
    if (!requireAdmin(req, res)) return
    const { data, error } = await supabase
      .from('pedidos')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ success: false, error: error.message })
    return res.status(200).json({ success: true, pedidos: data })
  }

  res.status(405).end()
}
