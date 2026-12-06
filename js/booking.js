/* EL JONY 😎 - 4-STEP BOOKING SYSTEM LOGIC (GOOGLE FORMS + LIVE SHEET SYNC) */

const GOOGLE_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSfjyUhJcqcmb7ansTgRrEUBLnUytphd4yEoUsyf4_sqLt2NWg/formResponse";

// URL de tu Web App de Apps Script (con doGet) para leer horarios ocupados en vivo
const APPS_SCRIPT_GET_URL = "https://script.google.com/macros/s/AKfycbyGKYsL5k8f1vOkSdlhb_3gimpHKUysgTQp87uYSC-0y4Ly-idvkU2hLrAxqfDkMLme/exec";

const FORM_ENTRIES = {
    servicio: "entry.146101875",
    dia: "entry.243008209",
    horario: "entry.1923938665",
    email: "entry.261352644",
    nombre: "entry.449601781"
};

let bookedSlotsByDate = {};
let isLoadingSlots = false;

let selectedBooking = {
    service: '',
    price: '',
    barber: 'El Jony',
    date: '',
    hour: '',
    time: ''
};

const availableHours = [
    "11:00", "11:30", "12:00", "12:30",
    "13:00", "13:30", "16:00", "16:30",
    "17:00", "17:30", "18:00", "18:30",
    "19:00", "19:30", "20:00", "20:30"
];

function normalizeDateToISO(rawDate) {
    if (!rawDate) return "";
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        return str;
    }
    const parts = str.split("/");
    if (parts.length === 3) {
        const [day, month, year] = parts;
        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    return str;
}

function normalizeHour(rawHour) {
    if (!rawHour) return "";
    const match = String(rawHour).match(/(\d{1,2}:\d{2})/);
    if (!match) return String(rawHour).trim();
    const [hh, mm] = match[1].split(":");
    return `${hh.padStart(2, "0")}:${mm}`;
}

function formatDateAR(isoDate) {
    if (!isoDate || !isoDate.includes('-')) return isoDate || '';
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
}

async function fetchBookedSlotsFromSheet() {
    if (!APPS_SCRIPT_GET_URL) return;

    isLoadingSlots = true;
    renderTimeButtons();

    try {
        const sep = APPS_SCRIPT_GET_URL.includes("?") ? "&" : "?";
        const response = await fetch(`${APPS_SCRIPT_GET_URL}${sep}_t=${Date.now()}`, {
            method: "GET",
            cache: "no-store"
        });
        const data = await response.json();

        const freshMap = {};
        if (data && Array.isArray(data.booked)) {
            data.booked.forEach(item => {
                const isoDate = normalizeDateToISO(item.date);
                const hour = normalizeHour(item.hour);
                if (!isoDate || !hour) return;
                if (!freshMap[isoDate]) freshMap[isoDate] = [];
                if (!freshMap[isoDate].includes(hour)) {
                    freshMap[isoDate].push(hour);
                }
            });
        }

        bookedSlotsByDate = freshMap;

        if (selectedBooking.date && selectedBooking.hour && isSlotBooked(selectedBooking.date, selectedBooking.hour)) {
            selectedBooking.hour = '';
            validateStep3();
        }
    } catch (error) {
        console.error("Error al consultar turnos ocupados en la planilla:", error);
    } finally {
        isLoadingSlots = false;
        renderTimeButtons();
    }
}

function isSlotBooked(date, hour) {
    const isoDate = normalizeDateToISO(date);
    const normHour = normalizeHour(hour);
    return Boolean(
        isoDate &&
        normHour &&
        bookedSlotsByDate[isoDate] &&
        bookedSlotsByDate[isoDate].includes(normHour)
    );
}

document.addEventListener('DOMContentLoaded', () => {
    const dateInput = document.getElementById('booking-date');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.min = today;
    }
    renderTimeButtons();
    fetchBookedSlotsFromSheet();
});

function renderTimeButtons() {
    const container = document.getElementById('time-slots-container');
    if (!container) return;

    if (isLoadingSlots) {
        container.innerHTML = `<p style="grid-column: 1 / -1; color: var(--text-secondary); font-size: 0.9rem;">Consultando horarios disponibles...</p>`;
        return;
    }

    const currentDate = selectedBooking.date;

    container.innerHTML = availableHours.map(hour => {
        const booked = isSlotBooked(currentDate, hour);
        const isSelected = !booked && selectedBooking.hour === hour;
        const classes = [
            "time-slot-btn",
            booked ? "booked" : "",
            isSelected ? "selected" : ""
        ].filter(Boolean).join(" ");

        return `
            <button
                type="button"
                class="${classes}"
                data-hour="${hour}"
                ${booked ? 'disabled aria-disabled="true" title="Horario en uso"' : `onclick="selectHour('${hour}')"`}>
                ${hour} hs
            </button>
        `;
    }).join('');
}

function selectService(serviceName, price) {
    selectedBooking.service = serviceName;
    selectedBooking.price = price;
    goToStep(2);
}

function selectHour(hour) {
    if (isSlotBooked(selectedBooking.date, hour)) {
        return;
    }

    selectedBooking.hour = hour;
    renderTimeButtons();
    validateStep3();
}

function validateStep2() {
    const dateInput = document.getElementById('booking-date');
    const nextBtn = document.getElementById('btn-to-step-3');
    const errorMsg = document.getElementById('step-2-error');

    const newDate = dateInput ? dateInput.value : '';
    if (newDate !== selectedBooking.date) {
        selectedBooking.date = newDate;
        if (selectedBooking.hour && isSlotBooked(selectedBooking.date, selectedBooking.hour)) {
            selectedBooking.hour = '';
        }
    }

    const isValid = Boolean(selectedBooking.date);

    if (nextBtn) {
        nextBtn.disabled = !isValid;
        nextBtn.style.opacity = isValid ? '1' : '0.5';
        nextBtn.style.cursor = isValid ? 'pointer' : 'not-allowed';
    }

    if (isValid && errorMsg) {
        errorMsg.style.display = 'none';
    }

    return isValid;
}

function validateStep3() {
    const nextBtn = document.getElementById('btn-to-step-4');
    const errorMsg = document.getElementById('step-3-error');

    const isValid = Boolean(
        selectedBooking.date &&
        selectedBooking.hour &&
        !isSlotBooked(selectedBooking.date, selectedBooking.hour)
    );

    if (nextBtn) {
        nextBtn.disabled = !isValid;
        nextBtn.style.opacity = isValid ? '1' : '0.5';
        nextBtn.style.cursor = isValid ? 'pointer' : 'not-allowed';
    }

    if (isValid && errorMsg) {
        errorMsg.style.display = 'none';
    }

    return isValid;
}

async function goToStep(stepNumber) {
    if (stepNumber >= 3 && !validateStep2()) {
        const errorMsg = document.getElementById('step-2-error');
        if (errorMsg) errorMsg.style.display = 'block';
        return;
    }

    if (stepNumber >= 4 && !validateStep3()) {
        const errorMsg = document.getElementById('step-3-error');
        if (errorMsg) errorMsg.style.display = 'block';
        return;
    }

    document.querySelectorAll('.booking-step').forEach(step => {
        step.style.display = 'none';
    });

    const targetStep = document.getElementById(`step-${stepNumber}`);
    if (targetStep) {
        targetStep.style.display = 'block';
    }

    for (let i = 1; i <= 4; i++) {
        const ind = document.getElementById(`step-${i}-indicator`);
        if (!ind) continue;
        if (i === stepNumber) {
            ind.style.background = 'var(--accent-gold)';
            ind.style.color = '#000';
        } else {
            ind.style.background = 'rgba(212, 175, 55, 0.15)';
            ind.style.color = 'var(--accent-gold)';
        }
    }

    if (stepNumber === 3) {
        const labelEl = document.getElementById('selected-date-label');
        if (labelEl) {
            labelEl.innerText = `Día elegido: ${formatDateAR(selectedBooking.date)}`;
        }
        await fetchBookedSlotsFromSheet();
        validateStep3();
    }

    if (stepNumber === 4) {
        const formattedDate = formatDateAR(selectedBooking.date);
        selectedBooking.time = `${formattedDate} a las ${selectedBooking.hour} hs`;

        const summaryEl = document.getElementById('booking-summary');
        if (summaryEl) {
            summaryEl.innerText = `Servicio: ${selectedBooking.service} (${selectedBooking.price}) | Turno: ${selectedBooking.time}`;
        }
    }
}

async function confirmBooking(event) {
    event.preventDefault();

    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const nameInput = document.getElementById('client-name');
    const emailInput = document.getElementById('client-email');

    const clientName = nameInput ? nameInput.value.trim() : '';
    const clientEmail = emailInput ? emailInput.value.trim() : '';

    if (!selectedBooking.service || !selectedBooking.date || !selectedBooking.hour) {
        alert("Por favor, seleccioná un servicio, un día y un horario antes de confirmar.");
        goToStep(1);
        return;
    }

    await fetchBookedSlotsFromSheet();
    if (isSlotBooked(selectedBooking.date, selectedBooking.hour)) {
        alert("Ese horario ya fue reservado para el día seleccionado. Elegí otro.");
        goToStep(3);
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = "ENVIANDO RESERVA...";
    }

    try {
        let iframe = document.getElementById("hidden_form_iframe");
        if (!iframe) {
            iframe = document.createElement("iframe");
            iframe.name = "hidden_form_iframe";
            iframe.id = "hidden_form_iframe";
            iframe.style.display = "none";
            document.body.appendChild(iframe);
        }

        const tempForm = document.createElement("form");
        tempForm.action = GOOGLE_FORM_URL;
        tempForm.method = "POST";
        tempForm.target = "hidden_form_iframe";
        tempForm.style.display = "none";

        const fields = {
            [FORM_ENTRIES.servicio]: selectedBooking.service,
            [FORM_ENTRIES.dia]: selectedBooking.date,
            [FORM_ENTRIES.horario]: `${selectedBooking.hour} hs`,
            [FORM_ENTRIES.email]: clientEmail,
            [FORM_ENTRIES.nombre]: clientName
        };

        Object.entries(fields).forEach(([entryName, value]) => {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = entryName;
            input.value = value;
            tempForm.appendChild(input);
        });

        document.body.appendChild(tempForm);
        tempForm.submit();
        tempForm.remove();

        const formattedDate = formatDateAR(selectedBooking.date);

        alert(
            `¡Turno registrado con El Jony 😎!\n\n` +
            `Cliente: ${clientName}\n` +
            `Servicio: ${selectedBooking.service} (${selectedBooking.price})\n` +
            `Fecha y hora: ${formattedDate} a las ${selectedBooking.hour} hs`
        );

        selectedBooking = { service: '', price: '', barber: 'El Jony', date: '', hour: '', time: '' };
        const dateInput = document.getElementById('booking-date');
        if (dateInput) dateInput.value = '';
        form.reset();
        await fetchBookedSlotsFromSheet();
        validateStep2();
        validateStep3();
        goToStep(1);
    } catch (error) {
        console.error("Error al enviar a Google Forms:", error);
        alert("Hubo un problema al registrar tu turno. Por favor, intentá nuevamente.");
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = "CONFIRMAR TURNO";
        }
    }
}
```[cite: 3, 9]

Con esto ya tenés los 3 archivos (`index.html`, `js/booking.js` y `css/style.css`) alineados con el formulario del Yoni y la planilla conectada[cite: 3, 6, 7, 9]. ¿Hacemos una prueba reservando un turno y borrándolo después de la planilla para ver que se libere?
    }
}
