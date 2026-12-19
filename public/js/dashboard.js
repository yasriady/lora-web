(() => {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const toggle = document.getElementById('sidebarToggle');
    const body = document.body;

    const closeSidebar = () => {
        sidebar?.classList.remove('open');
        backdrop?.classList.remove('show');
        body.classList.remove('sidebar-open');
    };

    toggle?.addEventListener('click', () => {
        if (window.matchMedia('(max-width: 767px)').matches) {
            sidebar?.classList.toggle('open');
            backdrop?.classList.toggle('show');
            body.classList.toggle('sidebar-open', sidebar?.classList.contains('open'));
            return;
        }

        body.classList.toggle('sidebar-collapse');
    });

    backdrop?.addEventListener('click', closeSidebar);

    document.querySelectorAll('[data-copy]').forEach((button) => {
        button.addEventListener('click', async () => {
            const value = button.getAttribute('data-copy') || '';
            try {
                await navigator.clipboard.writeText(value);
                const original = button.textContent;
                const copiedLabel = button.getAttribute('data-copied-label') || 'Copied';
                button.textContent = copiedLabel;
                setTimeout(() => {
                    button.textContent = original;
                }, 1500);
            } catch (error) {
                console.error(error);
            }
        });
    });

    const fillModalFromButton = (modal, button) => {
        if (!modal || !button) {
            return;
        }

        const form = modal.querySelector('form');
        const action = button.getAttribute('data-action');
        if (form && action) {
            form.action = action;
        }

        const raw = button.getAttribute('data-fill-edit');
        if (!raw) {
            return;
        }

        let payload = {};
        try {
            const decoded = raw && !raw.trim().startsWith('{')
                ? atob(raw)
                : raw;
            payload = JSON.parse(decoded);
        } catch (error) {
            console.error('Gagal membaca data edit:', error, raw);
            return;
        }

        Object.entries(payload).forEach(([key, value]) => {
            const field = modal.querySelector(`[name="${key}"]`);
            if (!field) {
                return;
            }

            if (field.tagName === 'SELECT') {
                field.value = value ?? '';
            } else {
                field.value = value == null ? '' : String(value);
            }
        });
    };

    document.querySelectorAll('.modal').forEach((modal) => {
        modal.addEventListener('show.bs.modal', (event) => {
            fillModalFromButton(modal, event.relatedTarget);
        });
    });

    const deleteModal = document.getElementById('confirmDeleteModal');
    const deleteForm = document.getElementById('confirmDeleteForm');
    const deleteInput = document.getElementById('confirmDeleteInput');
    const deleteSubmit = document.getElementById('confirmDeleteSubmit');
    const deleteLabel = document.getElementById('confirmDeleteLabel');
    const deleteHint = document.getElementById('confirmDeleteHint');
    const allowedWords = new Set(['delete', 'hapus']);

    const syncDeleteConfirm = () => {
        if (!deleteInput || !deleteSubmit) {
            return;
        }

        const value = deleteInput.value.trim().toLowerCase();
        const matched = allowedWords.has(value);
        deleteSubmit.disabled = !matched;
        deleteHint?.classList.toggle('d-none', matched || value === '');
    };

    deleteModal?.addEventListener('show.bs.modal', (event) => {
        const button = event.relatedTarget;
        if (!button || !deleteForm) {
            return;
        }

        const action = button.getAttribute('data-delete-action');
        const label = button.getAttribute('data-delete-label') || 'item ini';

        if (action) {
            deleteForm.action = action;
        }

        if (deleteLabel) {
            deleteLabel.textContent = label;
        }

        if (deleteInput) {
            deleteInput.value = '';
            deleteInput.focus();
        }

        syncDeleteConfirm();
    });

    deleteModal?.addEventListener('shown.bs.modal', () => {
        deleteInput?.focus();
    });

    deleteInput?.addEventListener('input', syncDeleteConfirm);

    deleteForm?.addEventListener('submit', (event) => {
        const value = (deleteInput?.value || '').trim().toLowerCase();
        if (!allowedWords.has(value)) {
            event.preventDefault();
            syncDeleteConfirm();
            deleteInput?.focus();
        }
    });

    const presetSchemas = {
        env_basic: {
            temperature: { label: 'Temperature', unit: '°C', type: 'number' },
            humidity: { label: 'Humidity', unit: '%', type: 'number' },
        },
        env_bme280: {
            temperature: { label: 'Temperature', unit: '°C', type: 'number' },
            humidity: { label: 'Humidity', unit: '%', type: 'number' },
            pressure: { label: 'Pressure', unit: 'hPa', type: 'number' },
        },
        soil_v1: {
            soil_moisture: { label: 'Soil Moisture', unit: '%', type: 'number' },
            temperature: { label: 'Soil Temp', unit: '°C', type: 'number' },
        },
        air_quality: {
            co2: { label: 'CO2', unit: 'ppm', type: 'number' },
            pm25: { label: 'PM2.5', unit: 'ug/m3', type: 'number' },
            pm10: { label: 'PM10', unit: 'ug/m3', type: 'number' },
            tvoc: { label: 'TVOC', unit: 'ppb', type: 'number' },
        },
        gps_tracker: {
            latitude: { label: 'Latitude', unit: 'deg', type: 'number' },
            longitude: { label: 'Longitude', unit: 'deg', type: 'number' },
            altitude: { label: 'Altitude', unit: 'm', type: 'number' },
            speed: { label: 'Speed', unit: 'km/h', type: 'number' },
        },
        custom: {},
    };

    const syncNodeTypeFields = (modal) => {
        if (!modal) {
            return;
        }

        const typeSelect = modal.querySelector('.js-node-type');
        const schemaWrap = modal.querySelector('.js-schema-wrap');
        const schemaInput = modal.querySelector('.js-schema-json');
        if (!typeSelect || !schemaWrap || !schemaInput) {
            return;
        }

        const selected = typeSelect.value;
        const isCustom = selected === 'custom';
        schemaWrap.style.display = isCustom ? '' : 'none';

        if (!isCustom) {
            schemaInput.value = JSON.stringify(presetSchemas[selected] || {}, null, 2);
        } else if (!schemaInput.value.trim()) {
            schemaInput.value = '{\n  \n}';
        }
    };

    document.querySelectorAll('.modal').forEach((modal) => {
        modal.addEventListener('shown.bs.modal', () => syncNodeTypeFields(modal));
        modal.querySelector('.js-node-type')?.addEventListener('change', () => syncNodeTypeFields(modal));
    });

    const dashboardRoot = document.getElementById('dashboardLive');
    if (dashboardRoot) {
        const formatCount = (value) => Number(value || 0).toLocaleString();

        const setUpdating = (widget, on) => {
            dashboardRoot.querySelectorAll(`[data-widget="${widget}"]`).forEach((node) => {
                node.classList.toggle('is-updating', on);
            });
        };

        const applyKpis = (data) => {
            const map = {
                statusText: data.statusText,
                gatewayCount: formatCount(data.gatewayCount),
                nodeCount: formatCount(data.nodeCount),
                onlineNodeCount: formatCount(data.onlineNodeCount),
                offlineNodeCount: formatCount(data.offlineNodeCount),
                todayPacketCount: formatCount(data.todayPacketCount),
                packetCount: formatCount(data.packetCount),
                todayPdrText: data.todayPdrText || '—',
                todayPdrMeta: data.todayPdrMeta || '',
            };

            Object.entries(map).forEach(([key, value]) => {
                dashboardRoot.querySelectorAll(`[data-bind="${key}"]`).forEach((node) => {
                    if (node.textContent !== String(value)) {
                        node.textContent = value;
                    }
                });
            });
        };

        const emptyRow = (colspan, text) => {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = colspan;
            const wrap = document.createElement('div');
            wrap.className = 'empty-state';
            const muted = document.createElement('div');
            muted.className = 'muted';
            muted.textContent = text;
            wrap.appendChild(muted);
            td.appendChild(wrap);
            tr.appendChild(td);
            return tr;
        };

        const applyTelemetry = (data) => {
            const tbody = dashboardRoot.querySelector('[data-bind-rows="telemetry"]');
            if (!tbody) {
                return;
            }

            tbody.replaceChildren();
            if (data.empty || !Array.isArray(data.rows) || data.rows.length === 0) {
                tbody.appendChild(emptyRow(7, data.emptyText || ''));
                return;
            }

            data.rows.forEach((row) => {
                const tr = document.createElement('tr');

                const time = document.createElement('td');
                time.className = 'mono';
                time.textContent = row.time || '—';
                tr.appendChild(time);

                const node = document.createElement('td');
                const nodeId = document.createElement('div');
                nodeId.className = 'mono';
                nodeId.textContent = row.node_id || '';
                const gatewayId = document.createElement('div');
                gatewayId.className = 'muted';
                gatewayId.style.fontSize = '12px';
                gatewayId.textContent = row.gateway_id || '';
                node.append(nodeId, gatewayId);
                tr.appendChild(node);

                const metrics = document.createElement('td');
                const wrap = document.createElement('div');
                wrap.className = 'd-flex flex-wrap gap-1';
                (row.metrics || []).forEach((metric) => {
                    const badge = document.createElement('span');
                    badge.className = 'badge-pill badge-info mono';
                    badge.textContent = `${metric.key}: ${metric.value}`;
                    wrap.appendChild(badge);
                });
                metrics.appendChild(wrap);
                tr.appendChild(metrics);

                ['boot_id', 'seq', 'interval', 'rssi'].forEach((key) => {
                    const td = document.createElement('td');
                    td.className = 'mono';
                    td.textContent = row[key] ?? '—';
                    tr.appendChild(td);
                });

                tbody.appendChild(tr);
            });
        };

        const applyLogs = (data) => {
            const tbody = dashboardRoot.querySelector('[data-bind-rows="logs"]');
            if (!tbody) {
                return;
            }

            tbody.replaceChildren();
            if (data.empty || !Array.isArray(data.rows) || data.rows.length === 0) {
                tbody.appendChild(emptyRow(2, data.emptyText || ''));
                return;
            }

            data.rows.forEach((row) => {
                const tr = document.createElement('tr');

                const event = document.createElement('td');
                const title = document.createElement('div');
                title.className = 'mono';
                title.textContent = row.event || '';
                const message = document.createElement('div');
                message.className = 'muted';
                message.style.fontSize = '12px';
                message.textContent = row.message || '';
                const time = document.createElement('div');
                time.className = 'muted';
                time.style.fontSize = '11px';
                time.textContent = row.time || '';
                event.append(title, message, time);
                tr.appendChild(event);

                const level = document.createElement('td');
                const badge = document.createElement('span');
                badge.className = `badge-pill ${row.levelClass || 'badge-info'}`;
                badge.textContent = row.level || '';
                level.appendChild(badge);
                tr.appendChild(level);

                tbody.appendChild(tr);
            });
        };

        const palette = ['#3c8dbc', '#00a65a', '#f39c12', '#dd4b39', '#00c0ef', '#605ca8', '#001F3F', '#39CCCC'];
        const chartCanvas = document.getElementById('envChart');
        const chartEmpty = document.getElementById('envChartEmpty');
        const gatewayFilter = document.getElementById('chartGatewayFilter');
        const nodeFilter = document.getElementById('chartNodeFilter');
        const fromFilter = document.getElementById('chartFromFilter');
        const toFilter = document.getElementById('chartToFilter');
        const rangeApply = document.getElementById('chartRangeApply');
        const rangeReset = document.getElementById('chartRangeReset');
        const showTemp = dashboardRoot.getAttribute('data-chart-temp') === '1';
        const showHum = dashboardRoot.getAttribute('data-chart-hum') === '1';
        const defaultWindowMinutes = Number(dashboardRoot.getAttribute('data-chart-window')) || 30;
        let envChart = null;
        let chartSince = null;
        let chartLive = true;
        let chartFromBound = null;
        let chartFilterKey = '';
        let appliedFrom = '';
        let appliedTo = '';

        const colorFor = (gatewayId, nodeId) => {
            const key = `${gatewayId}|${nodeId}`;
            let hash = 0;
            for (let i = 0; i < key.length; i += 1) {
                hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
            }
            return palette[hash % palette.length];
        };

        const pad2 = (value) => String(value).padStart(2, '0');

        const toLocalInputValue = (date) => {
            if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
                return '';
            }

            return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
                + `T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
        };

        const parseLocalInputValue = (value) => {
            if (!value) {
                return null;
            }

            const parsed = new Date(value);
            return Number.isNaN(parsed.getTime()) ? null : parsed;
        };

        const formatDisplayDateTime = (value) => {
            const date = value instanceof Date ? value : new Date(value);
            if (Number.isNaN(date.getTime())) {
                return '—';
            }

            return date.toLocaleString(undefined, {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            });
        };

        const fillDefaultRangeInputs = () => {
            const to = new Date();
            const from = new Date(to.getTime() - (defaultWindowMinutes * 60 * 1000));
            if (fromFilter) {
                fromFilter.value = toLocalInputValue(from);
            }
            if (toFilter) {
                toFilter.value = toLocalInputValue(to);
            }
        };

        const syncNodeFilterOptions = () => {
            if (!nodeFilter) {
                return;
            }

            const gatewayId = gatewayFilter?.value || '';
            Array.from(nodeFilter.options).forEach((option) => {
                if (!option.value) {
                    option.hidden = false;
                    return;
                }
                option.hidden = Boolean(gatewayId) && option.getAttribute('data-gateway') !== gatewayId;
            });

            const selected = nodeFilter.selectedOptions[0];
            if (selected?.hidden) {
                nodeFilter.value = '';
            }
        };

        const resetChart = () => {
            chartSince = null;
            if (envChart) {
                envChart.data.datasets = [];
                envChart.update('none');
            }
        };

        const updateChartSubtitle = (data = null) => {
            const subtitle = dashboardRoot.querySelector('[data-bind="chartSubtitle"]');
            if (!subtitle) {
                return;
            }

            if (data?.customRange && data.from && data.to) {
                const template = dashboardRoot.getAttribute('data-chart-subtitle-range') || ':from — :to';
                subtitle.textContent = template
                    .replace(':from', formatDisplayDateTime(data.from))
                    .replace(':to', formatDisplayDateTime(data.to));
                return;
            }

            subtitle.textContent = dashboardRoot.getAttribute('data-chart-subtitle-live')
                || `Last ${defaultWindowMinutes} minutes`;
        };

        const ensureChart = (showTemperature, showHumidity) => {
            if (!chartCanvas || typeof Chart === 'undefined') {
                return null;
            }

            if (envChart) {
                return envChart;
            }

            const scales = {
                x: {
                    type: 'time',
                    time: { tooltipFormat: 'HH:mm:ss', displayFormats: { minute: 'HH:mm', second: 'HH:mm:ss' } },
                    ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
                    grid: { color: 'rgba(210, 214, 222, 0.6)' },
                },
            };

            if (showTemperature) {
                scales.temperature = {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: '°C' },
                    grid: { color: 'rgba(210, 214, 222, 0.45)' },
                };
            }

            if (showHumidity) {
                scales.humidity = {
                    type: 'linear',
                    position: showTemperature ? 'right' : 'left',
                    title: { display: true, text: '%' },
                    min: 0,
                    max: 100,
                    grid: { drawOnChartArea: !showTemperature },
                };
            }

            envChart = new Chart(chartCanvas, {
                type: 'line',
                data: { datasets: [] },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    interaction: { mode: 'nearest', intersect: false },
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                    },
                    scales,
                    datasets: {
                        line: { pointRadius: 0, pointHoverRadius: 3, borderWidth: 2, tension: 0.25 },
                    },
                },
            });

            return envChart;
        };

        const applyChart = (data) => {
            const lastValues = dashboardRoot.querySelector('[data-bind="chartLastValues"]');
            const note = dashboardRoot.querySelector('[data-bind="chartNote"]');
            const series = Array.isArray(data.series) ? data.series : [];
            const incremental = Boolean(chartSince) && data.live !== false;
            const hasIncomingPoints = series.some((item) => (item.points || []).length > 0);
            const hasExistingPoints = Boolean(envChart?.data.datasets.some((dataset) => dataset.data.length > 0));

            chartLive = data.live !== false;
            chartFromBound = data.from ? new Date(data.from).getTime() : null;
            updateChartSubtitle(data);

            if (chartEmpty) {
                chartEmpty.hidden = hasIncomingPoints || hasExistingPoints;
            }

            if (note) {
                note.textContent = data.truncated ? (dashboardRoot.getAttribute('data-chart-truncated') || '') : '';
            }

            const chart = ensureChart(showTemp, showHum);
            if (!chart) {
                return;
            }

            const windowMs = (Number(data.windowMinutes) || defaultWindowMinutes) * 60 * 1000;
            const cutoff = Number.isFinite(chartFromBound)
                ? chartFromBound
                : (Date.now() - windowMs);
            const seen = new Set();

            series.forEach((item) => {
                seen.add(item.id);
                const color = colorFor(item.gateway_id, item.node_id);
                let dataset = chart.data.datasets.find((entry) => entry.id === item.id);
                if (!dataset) {
                    dataset = {
                        id: item.id,
                        label: item.label,
                        unit: item.unit,
                        yAxisID: item.axis,
                        borderColor: color,
                        backgroundColor: color,
                        borderDash: item.metric === 'humidity' ? [6, 4] : [],
                        data: [],
                    };
                    chart.data.datasets.push(dataset);
                } else {
                    dataset.label = item.label;
                    dataset.unit = item.unit;
                }

                const incoming = (item.points || [])
                    .filter((point) => point.t && point.v != null)
                    .map((point) => ({ x: point.t, y: point.v }));

                if (!incremental) {
                    dataset.data = incoming;
                } else if (incoming.length) {
                    const lastX = dataset.data.length ? dataset.data[dataset.data.length - 1].x : null;
                    incoming.forEach((point) => {
                        if (!lastX || point.x > lastX) {
                            dataset.data.push(point);
                        }
                    });
                }

                dataset.data = dataset.data.filter((point) => new Date(point.x).getTime() >= cutoff);
            });

            if (!incremental) {
                chart.data.datasets = chart.data.datasets.filter((dataset) => seen.has(dataset.id));
            }

            chart.update('none');

            if (lastValues) {
                lastValues.replaceChildren();
                chart.data.datasets.forEach((dataset) => {
                    const lastPoint = dataset.data[dataset.data.length - 1];
                    if (!lastPoint) {
                        return;
                    }
                    const chip = document.createElement('span');
                    chip.className = 'chart-chip';
                    const dot = document.createElement('span');
                    dot.className = 'chart-chip-dot';
                    dot.style.background = dataset.borderColor;
                    chip.appendChild(dot);
                    chip.appendChild(document.createTextNode(`${dataset.label}: ${lastPoint.y} ${dataset.unit || ''}`));
                    lastValues.appendChild(chip);
                });
            }

            if (chartLive && data.latest) {
                chartSince = data.latest;
            } else {
                chartSince = null;
            }
        };

        const chartUrl = dashboardRoot.getAttribute('data-chart-url');

        const pollers = [
            {
                key: 'kpis',
                url: dashboardRoot.getAttribute('data-kpis-url'),
                interval: 15000,
                apply: applyKpis,
            },
            {
                key: 'telemetry',
                url: dashboardRoot.getAttribute('data-telemetry-url'),
                randomInterval: true,
                minInterval: 3000,
                maxInterval: 7000,
                apply: applyTelemetry,
            },
            {
                key: 'logs',
                url: dashboardRoot.getAttribute('data-logs-url'),
                interval: 12000,
                apply: applyLogs,
            },
        ];

        if (chartUrl && chartCanvas) {
            pollers.push({
                key: 'chart',
                url: chartUrl,
                interval: 7000,
                apply: applyChart,
                buildUrl: () => {
                    const params = new URLSearchParams();
                    if (gatewayFilter?.value) {
                        params.set('gateway_id', gatewayFilter.value);
                    }
                    if (nodeFilter?.value) {
                        params.set('node_id', nodeFilter.value);
                    }
                    if (appliedFrom) {
                        params.set('from', appliedFrom);
                    }
                    if (appliedTo) {
                        params.set('to', appliedTo);
                    }
                    if (chartLive && chartSince) {
                        params.set('since', chartSince);
                    }
                    const query = params.toString();
                    return query ? `${chartUrl}?${query}` : chartUrl;
                },
                shouldPoll: () => chartLive,
            });
        }

        let stopped = false;

        const randomIntervalMs = (minMs = 3000, maxMs = 7000) =>
            minMs + Math.floor(Math.random() * (maxMs - minMs + 1));

        const poll = async (widget, { force = false } = {}) => {
            const requestUrl = widget.buildUrl ? widget.buildUrl() : widget.url;
            if (stopped || document.hidden || !requestUrl || widget.inflight) {
                return;
            }

            if (!force && typeof widget.shouldPoll === 'function' && !widget.shouldPoll()) {
                return;
            }

            widget.inflight = true;
            setUpdating(widget.key, true);

            try {
                const response = await fetch(requestUrl, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'same-origin',
                });

                if (response.status === 401 || response.status === 419) {
                    stopped = true;
                    pollers.forEach((item) => {
                        if (item.timerId) {
                            clearTimeout(item.timerId);
                        }
                    });
                    return;
                }

                if (!response.ok) {
                    return;
                }

                widget.apply(await response.json());
            } catch (error) {
                console.error(`Gagal refresh widget ${widget.key}`, error);
            } finally {
                widget.inflight = false;
                setUpdating(widget.key, false);
            }
        };

        const schedule = (widget) => {
            const delay = widget.randomInterval
                ? randomIntervalMs(widget.minInterval || 3000, widget.maxInterval || 7000)
                : widget.interval;

            if (widget.timerId) {
                clearTimeout(widget.timerId);
            }

            widget.timerId = setTimeout(async () => {
                await poll(widget);
                if (!stopped) {
                    schedule(widget);
                }
            }, delay);
        };

        pollers.forEach((widget) => schedule(widget));

        const chartWidget = pollers.find((widget) => widget.key === 'chart');
        if (chartWidget) {
            poll(chartWidget, { force: true });
        }

        const currentFilterKey = () =>
            `${gatewayFilter?.value || ''}|${nodeFilter?.value || ''}|${appliedFrom}|${appliedTo}`;

        const refreshChart = () => {
            chartFilterKey = currentFilterKey();
            syncNodeFilterOptions();
            resetChart();
            if (chartWidget) {
                poll(chartWidget, { force: true });
            }
        };

        const onChartFilterChange = () => {
            const nextKey = currentFilterKey();
            if (nextKey === chartFilterKey) {
                return;
            }
            refreshChart();
        };

        const applyChartRange = () => {
            const fromValue = fromFilter?.value || '';
            const toValue = toFilter?.value || '';

            if (!fromValue && !toValue) {
                appliedFrom = '';
                appliedTo = '';
                chartLive = true;
                refreshChart();
                return;
            }

            const fromDate = parseLocalInputValue(fromValue);
            const toDate = parseLocalInputValue(toValue);
            if (!fromDate || !toDate || fromDate >= toDate) {
                const message = dashboardRoot.getAttribute('data-chart-range-invalid')
                    || 'Choose a valid From/To range.';
                window.alert(message);
                return;
            }

            appliedFrom = fromDate.toISOString();
            appliedTo = toDate.toISOString();
            chartLive = (Date.now() - toDate.getTime()) <= 60 * 1000;
            refreshChart();
        };

        const resetChartRange = () => {
            appliedFrom = '';
            appliedTo = '';
            chartLive = true;
            fillDefaultRangeInputs();
            updateChartSubtitle(null);
            refreshChart();
        };

        fillDefaultRangeInputs();
        gatewayFilter?.addEventListener('change', onChartFilterChange);
        nodeFilter?.addEventListener('change', onChartFilterChange);
        rangeApply?.addEventListener('click', applyChartRange);
        rangeReset?.addEventListener('click', resetChartRange);
        fromFilter?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                applyChartRange();
            }
        });
        toFilter?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                applyChartRange();
            }
        });
        syncNodeFilterOptions();
        chartFilterKey = currentFilterKey();

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !stopped) {
                pollers.forEach((widget) => poll(widget));
            }
        });
    }

    const telemetryLiveRoot = document.getElementById('telemetryLive');
    if (telemetryLiveRoot) {
        const liveUrl = telemetryLiveRoot.getAttribute('data-live-url');
        const panel = telemetryLiveRoot.querySelector('[data-widget="telemetry-live"]');
        let inflight = false;
        let stopped = false;
        let timerId = null;

        const randomIntervalMs = () => 3000 + Math.floor(Math.random() * 4001);

        const setUpdating = (on) => {
            panel?.classList.toggle('is-updating', on);
        };

        const applyTelemetryLive = (data) => {
            const totalNode = telemetryLiveRoot.querySelector('[data-bind="total"]');
            if (totalNode && data.total !== undefined) {
                totalNode.textContent = Number(data.total || 0).toLocaleString();
            }

            const rowsLabel = telemetryLiveRoot.querySelector('[data-bind="rowsLabel"]');
            if (rowsLabel && data.rowsLabel) {
                rowsLabel.textContent = data.rowsLabel;
            }

            const pdrNode = telemetryLiveRoot.querySelector('[data-bind="pdr"]');
            if (pdrNode) {
                if (data.pdr && data.pdr.text) {
                    pdrNode.textContent = `${data.pdr.label}: ${data.pdr.text}`;
                    pdrNode.classList.remove('d-none');
                } else {
                    pdrNode.textContent = '';
                    pdrNode.classList.add('d-none');
                }
            }

            const footerWrap = telemetryLiveRoot.querySelector('[data-bind="footer-wrap"]');
            const footerMeta = telemetryLiveRoot.querySelector('[data-bind="footer"]');
            if (footerWrap && footerMeta) {
                if (data.footer) {
                    footerMeta.textContent = data.footer;
                    footerWrap.classList.remove('d-none');
                } else {
                    footerMeta.textContent = '';
                    footerWrap.classList.add('d-none');
                }
            }

            const tbody = telemetryLiveRoot.querySelector('[data-bind-rows="telemetry"]');
            if (!tbody) {
                return;
            }

            tbody.replaceChildren();

            if (data.empty || !Array.isArray(data.rows) || data.rows.length === 0) {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = 10;
                const wrap = document.createElement('div');
                wrap.className = 'empty-state';
                const title = document.createElement('h3');
                title.textContent = data.emptyTitle || '';
                const body = document.createElement('p');
                body.className = 'muted mb-0';
                body.textContent = data.emptyBody || '';
                wrap.append(title, body);
                td.appendChild(wrap);
                tr.appendChild(td);
                tbody.appendChild(tr);
                return;
            }

            data.rows.forEach((row) => {
                const tr = document.createElement('tr');

                const timeTd = document.createElement('td');
                const timeMain = document.createElement('div');
                timeMain.className = 'mono';
                timeMain.textContent = row.timestamp || '—';
                const timeRel = document.createElement('div');
                timeRel.className = 'muted';
                timeRel.style.fontSize = '0.75rem';
                timeRel.textContent = row.relative || '';
                timeTd.append(timeMain, timeRel);
                tr.appendChild(timeTd);

                ['gateway_id', 'node_id', 'boot_id', 'seq', 'interval'].forEach((key) => {
                    const td = document.createElement('td');
                    td.className = 'mono';
                    td.textContent = row[key] || '—';
                    tr.appendChild(td);
                });

                const metricsTd = document.createElement('td');
                const wrap = document.createElement('div');
                wrap.className = 'd-flex flex-wrap gap-1';
                if (Array.isArray(row.metrics) && row.metrics.length > 0) {
                    row.metrics.forEach((metric) => {
                        const badge = document.createElement('span');
                        badge.className = 'badge-pill badge-info mono';
                        badge.textContent = `${metric.key}: ${metric.value}`;
                        wrap.appendChild(badge);
                    });
                } else {
                    const muted = document.createElement('span');
                    muted.className = 'muted';
                    muted.textContent = '—';
                    wrap.appendChild(muted);
                }
                metricsTd.appendChild(wrap);
                tr.appendChild(metricsTd);

                ['battery', 'rssi', 'snr'].forEach((key) => {
                    const td = document.createElement('td');
                    td.className = 'mono';
                    td.textContent = row[key] || '—';
                    tr.appendChild(td);
                });

                tbody.appendChild(tr);
            });
        };

        const poll = async () => {
            if (stopped || document.hidden || !liveUrl || inflight) {
                return;
            }

            inflight = true;
            setUpdating(true);

            try {
                const response = await fetch(liveUrl, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'same-origin',
                });

                if (response.status === 401 || response.status === 419) {
                    stopped = true;
                    if (timerId) {
                        clearTimeout(timerId);
                    }
                    return;
                }

                if (!response.ok) {
                    return;
                }

                applyTelemetryLive(await response.json());
            } catch (error) {
                console.error('Gagal refresh telemetry live', error);
            } finally {
                inflight = false;
                setUpdating(false);
            }
        };

        const schedule = () => {
            timerId = setTimeout(async () => {
                await poll();
                if (!stopped) {
                    schedule();
                }
            }, randomIntervalMs());
        };

        schedule();

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !stopped) {
                poll();
            }
        });
    }
})();
