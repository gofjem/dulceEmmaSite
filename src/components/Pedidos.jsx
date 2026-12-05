import { useState, useRef, useEffect } from 'react'
import { Send, CheckCircle, User, MapPin, ShoppingBag, CreditCard, AlertCircle, Plus, Trash2 } from 'lucide-react'
import { crearPedido, getProductos, getPromociones } from '../services/api'
import { COMBOS_GALLETAS } from '../data/productos'

const formatPrecio = (n) => `$${n.toLocaleString('es-CL')}`

const inputClass =
  'w-full bg-white border border-dorado/30 rounded-xl px-4 py-3 font-montserrat text-chocolate placeholder-cafe/40 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorado/50 focus-visible:border-dorado transition-[border-color,box-shadow]'

const lineaInicial = { productoId: '', variacionIdx: '', cantidad: '1', sabores: [] }

const estadoInicial = {
  nombre: '', apellido: '', telefono: '', correo: '',
  calle: '', numero: '', comuna: '', ciudad: '', referencias: '',
  lineas: [{ ...lineaInicial }], fecha: '',
  metodoPago: 'transferencia',
  mensaje: '',
}

function SectionHeader({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-dorado/20">
      <Icon size={15} className="text-dorado shrink-0" />
      <span className="font-montserrat text-crema/70 text-xs uppercase tracking-widest font-semibold">{title}</span>
    </div>
  )
}

function ComboSabores({ linea, lineaIdx, productos, onChange }) {
  const combo = COMBOS_GALLETAS.find((c) => c.id === linea.productoId)
  if (!combo) return null
  return combo.slots.map((tipo, si) => {
    const opciones = productos.filter((p) => p.categoria === 'Cookie' && p.tipo_galleta === tipo)
    return (
      <select
        key={si}
        aria-label={`Sabor ${si + 1} del combo`}
        value={linea.sabores?.[si] ?? ''}
        onChange={(e) => onChange(lineaIdx, si, e.target.value)}
        required
        className={`${inputClass} mt-2`}
      >
        <option value="">Sabor {si + 1} ({tipo === 'clasica' ? 'clásica' : 'premium'})…</option>
        {opciones.map((p) => (
          <option key={p.id} value={p.id}>{p.nombre.replace('Galletas New York ', '')}</option>
        ))}
      </select>
    )
  })
}

export default function Pedidos() {
  const [productos, setProductos] = useState([])
  const [promociones, setPromociones] = useState([])
  const [form, setForm] = useState(estadoInicial)
  const [resultado, setResultado] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const sectionRef = useRef(null)

  useEffect(() => {
    getProductos().then(setProductos).catch(console.error)
    getPromociones().then(setPromociones).catch(console.error)
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) entry.target.classList.add('visible') },
      { threshold: 0.1 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const onLineaChange = (i, campo, valor) => {
    const lineas = form.lineas.map((l, idx) => {
      if (idx !== i) return l
      const next = { ...l, [campo]: valor }
      if (campo === 'productoId') { next.variacionIdx = ''; next.sabores = [] }
      return next
    })
    setForm({ ...form, lineas })
  }
  const addLinea = () => setForm({ ...form, lineas: [...form.lineas, { ...lineaInicial }] })
  const removeLinea = (i) => setForm({ ...form, lineas: form.lineas.filter((_, idx) => idx !== i) })
  const onSaborChange = (lineaIdx, si, valor) => {
    const lineas = form.lineas.map((l, i) => {
      if (i !== lineaIdx) return l
      const sabores = [...(l.sabores ?? [])]
      sabores[si] = valor
      return { ...l, sabores }
    })
    setForm({ ...form, lineas })
  }

  const lineasConProducto = form.lineas.map((l) => {
    const pid = String(l.productoId)
    const item = pid.startsWith('combo-')
      ? COMBOS_GALLETAS.find((c) => c.id === pid)
      : pid.startsWith('pr-')
        ? promociones.find((p) => p.id === Number(pid.slice(3)))
        : productos.find((p) => p.id === Number(pid))
    const variac = item?.variaciones?.length > 0 && l.variacionIdx !== ''
      ? item.variaciones[Number(l.variacionIdx)]
      : null
    return { ...l, item, variac }
  })
  const total = lineasConProducto.reduce((sum, l) => {
    const precio = l.variac ? l.variac.precio : (l.item?.precio ?? 0)
    return sum + precio * Number(l.cantidad)
  }, 0)

  const onSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const pedido = {
        cliente: {
          nombre: form.nombre,
          apellido: form.apellido,
          telefono: form.telefono,
          correo: form.correo,
        },
        direccion: {
          calle: form.calle,
          numero: form.numero,
          comuna: form.comuna,
          ciudad: form.ciudad,
          referencias: form.referencias,
        },
        productos: lineasConProducto.map((l) => {
          if (String(l.productoId).startsWith('combo-')) {
            const sabores = (l.sabores ?? []).map((sid) => {
              const p = productos.find((prod) => prod.id === Number(sid))
              return p ? p.nombre.replace('Galletas New York ', '') : '?'
            }).join(' + ')
            return { productoId: null, comboId: l.productoId, nombre: `${l.item?.nombre ?? ''} — ${sabores}`, cantidad: Number(l.cantidad), precioUnitario: l.item?.precio ?? 0 }
          }
          const isPromo = String(l.productoId).startsWith('pr-')
          return {
            productoId: isPromo ? null : Number(l.productoId),
            promocionId: isPromo ? Number(String(l.productoId).slice(3)) : null,
            nombre: l.variac ? `${l.item?.nombre ?? ''} — ${l.variac.nombre}` : (l.item?.nombre ?? ''),
            cantidad: Number(l.cantidad),
            precioUnitario: l.variac ? l.variac.precio : (l.item?.precio ?? 0),
          }
        }),
        total,
        fechaEntrega: form.fecha,
        metodoPago: form.metodoPago,
        mensaje: form.mensaje,
        estado: 'Pendiente',
      }
      const resp = await crearPedido(pedido)
      if (resp.success) {
        setResultado({ numeroPedido: resp.numeroPedido, nombre: form.nombre, total })

        const lineas = [
          `🎂 *Pedido Dulce Emma*`,
          `📋 N° ${resp.numeroPedido}`,
          `👤 ${form.nombre} ${form.apellido} | ${form.telefono}`,
          ...lineasConProducto.map((l) => {
            let nombre, precio
            if (String(l.productoId).startsWith('combo-')) {
              const sabores = (l.sabores ?? []).map((sid) => {
                const p = productos.find((prod) => prod.id === Number(sid))
                return p ? p.nombre.replace('Galletas New York ', '') : '?'
              }).join(' + ')
              nombre = `${l.item?.nombre ?? ''} (${sabores})`
              precio = l.item?.precio ?? 0
            } else {
              nombre = l.variac ? `${l.item?.nombre ?? ''} — ${l.variac.nombre}` : (l.item?.nombre ?? '')
              precio = l.variac ? l.variac.precio : (l.item?.precio ?? 0)
            }
            return `📦 ${nombre} x${l.cantidad} — ${formatPrecio(precio * Number(l.cantidad))}`
          }),
          `📅 Entrega: ${form.fecha}`,
          `💳 Pago: ${form.metodoPago}`,
          `📍 ${form.calle} ${form.numero}, ${form.comuna}, ${form.ciudad}`,
          form.mensaje ? `💬 ${form.mensaje}` : null,
        ].filter(Boolean).join('\n')

        window.open(`https://wa.me/56941077311?text=${encodeURIComponent(lineas)}`, '_blank')
      }
    } catch {
      setError('Hubo un problema al enviar tu pedido. Por favor intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setResultado(null)
    setForm(estadoInicial)
    setError('')
  }

  const minFecha = new Date().toISOString().split('T')[0]

  return (
    <section id="pedidos" className="py-20 md:py-28 bg-chocolate relative overflow-hidden">
      <div className="absolute top-0 right-0 w-72 h-72 rounded-full bg-cafe/10 -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-56 h-56 rounded-full bg-dorado/5 translate-y-1/2 -translate-x-1/2" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-dorado/60 to-transparent" />

      <div className="max-w-2xl mx-auto px-4 relative">
        <div ref={sectionRef} className="reveal text-center mb-12">
          <p className="font-montserrat text-dorado/80 tracking-widest uppercase text-sm mb-2">✦ Pedidos especiales ✦</p>
          <h2 className="font-playfair text-3xl md:text-4xl text-crema font-bold">Haz tu pedido</h2>
          <div className="w-16 h-0.5 bg-dorado mx-auto my-4" />
          <p className="font-montserrat text-crema/60 text-sm">
            Te confirmaremos disponibilidad por WhatsApp.
          </p>
        </div>

        <div className="bg-crema/5 backdrop-blur-sm border border-dorado/20 rounded-3xl p-6 md:p-10">
          {resultado ? (
            <div className="text-center py-8">
              <CheckCircle className="text-dorado mx-auto mb-4" size={56} />
              <h3 className="font-playfair text-2xl text-crema mb-1">¡Pedido recibido!</h3>
              <p className="font-montserrat text-dorado text-base font-semibold mb-1">{resultado.numeroPedido}</p>
              <p className="font-montserrat text-crema/50 text-sm mb-4">Total: {formatPrecio(resultado.total)}</p>
              <p className="font-montserrat text-crema/70 text-sm mb-6">
                Gracias, <strong className="text-dorado">{resultado.nombre}</strong>. Te abrimos WhatsApp con el resumen — si no se abrió solo, escríbenos al +56 9 4107 7311. ♥
              </p>
              <button onClick={resetForm} className="btn-outline text-sm">
                Hacer otro pedido
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-7">

              {/* ── Datos personales ── */}
              <div>
                <SectionHeader icon={User} title="Datos personales" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="nombre" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Nombre *</label>
                    <input id="nombre" type="text" name="nombre" value={form.nombre} onChange={onChange} placeholder="Tu nombre…" required autoComplete="given-name" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="apellido" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Apellido *</label>
                    <input id="apellido" type="text" name="apellido" value={form.apellido} onChange={onChange} placeholder="Tu apellido…" required autoComplete="family-name" className={inputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label htmlFor="telefono" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Teléfono *</label>
                    <input id="telefono" type="tel" name="telefono" value={form.telefono} onChange={onChange} placeholder="+56 9 xxxx xxxx" required autoComplete="tel" spellCheck={false} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="correo" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Correo *</label>
                    <input id="correo" type="email" name="correo" value={form.correo} onChange={onChange} placeholder="tu@correo.com" required autoComplete="email" spellCheck={false} className={inputClass} />
                  </div>
                </div>
              </div>

              {/* ── Dirección de entrega ── */}
              <div>
                <SectionHeader icon={MapPin} title="Dirección de entrega" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="calle" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Calle *</label>
                    <input id="calle" type="text" name="calle" value={form.calle} onChange={onChange} placeholder="Nombre de la calle…" required autoComplete="address-line1" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="numero" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Número *</label>
                    <input id="numero" type="text" name="numero" value={form.numero} onChange={onChange} placeholder="Ej. 1234" required autoComplete="address-line2" className={inputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label htmlFor="comuna" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Comuna *</label>
                    <input id="comuna" type="text" name="comuna" value={form.comuna} onChange={onChange} placeholder="Tu comuna…" required className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="ciudad" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Ciudad *</label>
                    <input id="ciudad" type="text" name="ciudad" value={form.ciudad} onChange={onChange} placeholder="Tu ciudad…" required autoComplete="address-level2" className={inputClass} />
                  </div>
                </div>
                <div className="mt-4">
                  <label htmlFor="referencias" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Referencias</label>
                  <input id="referencias" type="text" name="referencias" value={form.referencias} onChange={onChange} placeholder="Ej. depto 3B, portón azul, junto a farmacia…" className={inputClass} />
                </div>
              </div>

              {/* ── Tu pedido ── */}
              <div>
                <SectionHeader icon={ShoppingBag} title="Tu pedido" />
                <div className="space-y-3">
                  {form.lineas.map((linea, i) => (
                    <div key={i} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                      <div className="sm:col-span-2">
                        {i === 0 && <label htmlFor="producto-0" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Producto *</label>}
                        <select id={`producto-${i}`} aria-label={i > 0 ? `Producto ${i + 1}` : undefined} value={linea.productoId} onChange={(e) => onLineaChange(i, 'productoId', e.target.value)} required className={inputClass}>
                          <option value="">Seleccionar…</option>
                          {productos.length > 0 && (
                            <optgroup label="Productos">
                              {productos.map((p) => (
                                <option key={p.id} value={p.id}>{p.nombre}{!p.variaciones?.length ? ` — ${formatPrecio(p.precio)}` : ''}</option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="🎁 Combos de Galletas">
                            {COMBOS_GALLETAS.map((c) => (
                              <option key={c.id} value={c.id}>{c.nombre} — {formatPrecio(c.precio)}</option>
                            ))}
                          </optgroup>
                          {promociones.length > 0 && (
                            <optgroup label="🎁 Otras promociones">
                              {promociones.map((p) => (
                                <option key={`pr-${p.id}`} value={`pr-${p.id}`}>{p.nombre} — {formatPrecio(p.precio)}</option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        {lineasConProducto[i]?.item?.variaciones?.length > 0 && (
                          <select
                            aria-label={`Tamaño del producto ${i + 1}`}
                            value={linea.variacionIdx}
                            onChange={(e) => onLineaChange(i, 'variacionIdx', e.target.value)}
                            required
                            className={`${inputClass} mt-2`}
                          >
                            <option value="">Seleccionar tamaño…</option>
                            {lineasConProducto[i].item.variaciones.map((v, vi) => (
                              <option key={vi} value={vi}>{v.nombre} — {formatPrecio(v.precio)}</option>
                            ))}
                          </select>
                        )}
                        {String(linea.productoId).startsWith('combo-') && (
                          <ComboSabores linea={linea} lineaIdx={i} productos={productos} onChange={onSaborChange} />
                        )}
                      </div>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          {i === 0 && <label htmlFor="cantidad-0" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Cantidad *</label>}
                          <input id={`cantidad-${i}`} aria-label={i > 0 ? `Cantidad del producto ${i + 1}` : undefined} type="number" value={linea.cantidad} onChange={(e) => onLineaChange(i, 'cantidad', e.target.value)} min="1" max="100" required className={inputClass} />
                        </div>
                        {form.lineas.length > 1 && (
                          <button type="button" onClick={() => removeLinea(i)} className="shrink-0 text-rosa/80 hover:text-rosa p-3" aria-label="Quitar producto">
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <button type="button" onClick={addLinea} className="mt-3 flex items-center gap-1.5 font-montserrat text-dorado text-sm hover:text-crema transition-colors">
                  <Plus size={16} /> Agregar otro producto
                </button>

                {total > 0 && (
                  <div className="mt-3 text-right">
                    <span className="font-montserrat text-crema/50 text-xs uppercase tracking-wider">Total estimado: </span>
                    <span className="font-playfair text-dorado text-xl font-bold">{formatPrecio(total)}</span>
                  </div>
                )}

                <div className="mt-4">
                  <label htmlFor="fecha" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Fecha de entrega *</label>
                  <input id="fecha" type="date" name="fecha" value={form.fecha} onChange={onChange} required min={minFecha} className={inputClass} />
                </div>
              </div>

              {/* ── Método de pago ── */}
              <div>
                <SectionHeader icon={CreditCard} title="Método de pago" />
                <p className={`${inputClass} text-crema/70`}>Transferencia bancaria</p>
                <p className="font-montserrat text-crema/40 text-xs mt-2">
                  Te enviaremos las instrucciones de pago al confirmar el pedido.
                </p>
              </div>

              {/* ── Mensaje especial ── */}
              <div>
                <label htmlFor="mensaje" className="block font-montserrat text-crema/70 text-xs uppercase tracking-wider mb-1.5">Mensaje especial</label>
                <textarea
                  id="mensaje"
                  name="mensaje"
                  value={form.mensaje}
                  onChange={onChange}
                  placeholder="¿Algún detalle especial? ¿Dedicatoria? ¿Alergias?"
                  rows={3}
                  className={`${inputClass} resize-none`}
                />
              </div>

              {error && (
                <div role="alert" className="flex items-center gap-2 text-rosa font-montserrat text-sm">
                  <AlertCircle size={16} aria-hidden="true" className="shrink-0" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-dorado hover:bg-cafe text-chocolate font-montserrat font-semibold py-4 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl disabled:opacity-70"
              >
                {loading ? (
                  <span className="animate-pulse">Enviando…</span>
                ) : (
                  <>
                    <Send size={18} />
                    Enviar pedido
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
