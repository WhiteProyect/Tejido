import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Icon from '../Icon.jsx';
import ImageField from '../ImageField.jsx';
import { ConfirmDialog } from '../gestor/edit/common.jsx';
import { PANEL, PANEL_TITLE } from '../uiStyles.js';
import { useToast } from '../../context/ToastContext.jsx';
import { apiRequest } from '../../utils/api.js';
import { cdnImage } from '../../utils/cloudinaryUrl.js';
import { MUNICIPALITY_LIST } from '../../utils/municipalities.js';
import { coverFallback, loadMunicipalityImages, setMunicipalityImages, useMunicipalityImages } from '../../utils/municipalityImages.js';

// Imagenes de los municipios (#admin-dashboard/municipios): por municipio, la de tarjeta (hub #municipios, 5:2)
// y la de portada (#municipio/<slug>). Cada una se sube con ImageField (scope "municipality", Cloudinary
// tejido/municipios) y se guarda al terminar (PUT /api/admin/municipalities/{slug}/images); "Quitar imagen"
// pide una confirmacion breve y guarda null. Sin imagen, el sitio muestra un color solido: la vista previa
// lo muestra igual. Tras cada cambio, setMunicipalityImages actualiza todo lo montado.
// Proporciones de las vistas previas: tarjeta 5:2 (MunicipalityCard); portada 12:5, la de MunicipalityCover en
// escritorio (min-h 440 px en ~1056 px de ancho; en celulares la portada es casi cuadrada y recorta los lados).
const EASE = [0.22, 1, 0.36, 1];
const FIELDS = {
  card_url: { label: 'Imagen de tarjeta', where: 'la tarjeta de #municipios', aspect: 'aspect-[5/2]', size: '1500 × 600 px (5:2)', short: 'tarjeta' },
  cover_url: { label: 'Imagen de portada', where: 'la portada del municipio', aspect: 'aspect-[12/5]', size: '2400 × 1000 px (12:5); en celulares se recorta a lo ancho', short: 'portada' },
};

function Preview({ url, color, aspect, label }) {
  const reduce = useReducedMotion();
  return (
    <div className={`relative ${aspect} overflow-hidden rounded-[14px] border border-[#e2d9ca]`} style={{ backgroundColor: color }} data-vista-previa={url ? 'foto' : 'color'}>
      <AnimatePresence initial={false}>
        {url && (
          <motion.img key={url} src={cdnImage(url, { width: 960 })} alt={`Vista previa: ${label}`} className="absolute inset-0 size-full object-cover"
            initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.3, ease: EASE }} />
        )}
      </AnimatePresence>
      {!url && (
        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-paper py-1 px-2.5 text-[12px] font-bold text-ink" data-sin-imagen>Sin imagen: se muestra un color sólido</span>
      )}
    </div>
  );
}

function ImageSlot({ municipality, field, url, busy, onSave, onAskRemove }) {
  const info = FIELDS[field];
  const color = field === 'card_url' ? municipality.dot : coverFallback(municipality.slug);
  return (
    <div className="grid content-start gap-2.5" data-campo={field}>
      <Preview url={url} color={color} aspect={info.aspect} label={`${info.label} de ${municipality.name}`} />
      <ImageField label={info.label} value={url || ''} onChange={() => {}} onUploaded={(next) => onSave(field, next)} onRemove={() => onAskRemove(field)}
        scope="municipality" disabled={busy} linkOption={false} thumb={false}
        hint={`Tamaño recomendado: ${info.size}. Se ve en ${info.where}.`} />
    </div>
  );
}

function MunicipalityImagesCard({ municipality, images, index }) {
  const { showToast } = useToast();
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null); // 'card_url' | 'cover_url'

  async function save(field, value) {
    setBusy(true);
    try {
      const map = await apiRequest(`/api/admin/municipalities/${municipality.slug}/images`, { method: 'PUT', body: { [field]: value } });
      setMunicipalityImages(map);
      showToast(value
        ? { tone: 'menta', eyebrow: municipality.name, title: `Imagen de ${FIELDS[field].short} guardada`, text: `Ya se ve en ${FIELDS[field].where}.` }
        : { tone: 'menta', eyebrow: municipality.name, title: `Imagen de ${FIELDS[field].short} quitada`, text: 'Se muestra el color sólido.' });
    } catch (error) {
      showToast({ tone: 'naranja', title: 'No se pudo guardar la imagen', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.article className="grid content-start gap-5 rounded-[22px] border border-[#e2d9ca] bg-white p-5 max600:p-4" data-municipio-admin={municipality.slug} aria-busy={busy}
      initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.32, delay: reduce ? 0 : index * 0.05, ease: EASE }}>
      <header className="flex items-center gap-3">
        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: municipality.dot }} aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="normal-case m-0 text-[19px] font-bold tracking-[-.01em] text-ink">{municipality.name}</h3>
          <p className="m-0 text-[14px] text-[#53645c]">{municipality.cardLine}</p>
        </div>
      </header>
      {Object.keys(FIELDS).map((field) => (
        <ImageSlot key={field} municipality={municipality} field={field} url={images?.[field] || null} busy={busy} onSave={save} onAskRemove={setRemoving} />
      ))}
      {removing && (
        <ConfirmDialog title={`¿Quitar la ${FIELDS[removing].label.toLowerCase()} de ${municipality.name}?`} danger confirmLabel="Sí, quitar"
          text="En su lugar se verá el color sólido del municipio." onCancel={() => setRemoving(null)}
          onConfirm={() => { const field = removing; setRemoving(null); save(field, null); }} />
      )}
    </motion.article>
  );
}

export default function MunicipalitiesPanel() {
  const images = useMunicipalityImages();
  const { showToast } = useToast();
  useEffect(() => {
    loadMunicipalityImages().then((data) => { if (!data || !Object.keys(data).length) showToast({ tone: 'naranja', title: 'No se pudieron cargar las imágenes' }); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className={PANEL} aria-labelledby="admin-municipios">
      <h2 id="admin-municipios" className={`${PANEL_TITLE} flex items-center gap-3`}><Icon name="map" className="size-6 text-river" /> Imágenes de los municipios</h2>
      <p className="mt-2 mb-0 max-w-[700px] text-[15px] text-muted">
        La imagen de tarjeta se ve en #municipios y en la vista previa del mapa del inicio; la de portada, arriba de la página de cada municipio. Sin imagen se muestra el color del municipio.
      </p>
      {images === null ? (
        <div className="@container mt-6" aria-busy="true" aria-label="Cargando las imágenes">
          <div className="grid grid-cols-1 gap-5 @min-[860px]:grid-cols-2">
            {[0, 1].map((i) => <div key={i} className="h-[420px] rounded-[22px] bg-[#f3ece0] motion-safe:animate-pulse" />)}
          </div>
        </div>
      ) : (
        <div className="@container mt-6">
          <div className="grid grid-cols-1 gap-5 @min-[860px]:grid-cols-2" data-lista-municipios-admin>
            {MUNICIPALITY_LIST.map((municipality, index) => (
              <MunicipalityImagesCard key={municipality.slug} municipality={municipality} images={images[municipality.slug]} index={index} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
