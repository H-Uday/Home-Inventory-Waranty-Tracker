const STORAGE_KEY = "home-inventory-warranty-items";
const form = document.getElementById("item-form");
const itemList = document.getElementById("item-list");
const clearButton = document.getElementById("clear-storage");
const backupButton = document.getElementById("backup-data");
const searchInput = document.getElementById("search-query");
const filterSelect = document.getElementById("filter-mode");
const totalValueNode = document.getElementById("total-value");
const receiptFileInput = document.getElementById("receipt-file");
const receiptPreviewRow = document.getElementById("receipt-preview-row");
const receiptPreview = document.getElementById("receipt-preview");
const formError = document.getElementById("form-error");
const currencyInput = document.getElementById("item-currency");
const sampleDataButton = document.getElementById("sample-data");
const removeExpiredButton = document.getElementById("remove-expired");

let temporaryReceiptData = "";

async function extractReceiptData(file) {
  const ocrStatus = document.getElementById("ocr-status");
  const ocrMessage = document.getElementById("ocr-message");

  try {
    ocrStatus.hidden = false;
    ocrStatus.classList.add("processing");
    ocrStatus.classList.remove("error");
    ocrMessage.textContent = "📖 Extracting text from receipt...";

    const reader = new FileReader();
    reader.onload = async (event) => {
      const imageData = event.target.result;

      const worker = await Tesseract.createWorker();
      const result = await worker.recognize(imageData);
      const text = result.data.text;
      await worker.terminate();

      const extractedData = parseReceiptText(text);

      ocrStatus.classList.remove("processing");

      if (extractedData) {
        ocrStatus.classList.remove("error");
        ocrMessage.textContent = `✓ Extracted: ${extractedData.itemName || "item"} (${extractedData.category}) • ${formatCurrency(
          extractedData.price || 0,
          "USD"
        )}`;

        const dateInput = document.getElementById("purchase-date");

        if (extractedData.itemName) {
          document.getElementById("item-name").value = extractedData.itemName;
        }
        if (extractedData.price) {
          document.getElementById("item-price").value = extractedData.price;
        }
        if (extractedData.date) {
          dateInput.value = extractedData.date;
        } else if (!dateInput.value) {
          const today = new Date();
          dateInput.value = today.toISOString().split("T")[0];
        }
        if (extractedData.category) {
          document.getElementById("item-category").value = extractedData.category;
        }

        setTimeout(() => {
          ocrStatus.hidden = true;
        }, 3000);
      } else {
        ocrStatus.classList.add("error");
        ocrMessage.textContent = "⚠ Could not extract details. Please fill in manually.";
      }
    };
    reader.readAsDataURL(file);
  } catch (error) {
    ocrStatus.classList.add("error");
    ocrStatus.classList.remove("processing");
    ocrMessage.textContent = "❌ Error reading receipt. Please try again or fill manually.";
    console.error("OCR error:", error);
  }
}

function parseReceiptText(text) {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);

  // Extract price (look for dollar amounts)
  let price = null;
  const pricePattern = /\$?\s*(\d+[.,]\d{2}|\d+)/g;
  const prices = [];
  let match;
  while ((match = pricePattern.exec(text)) !== null) {
    const amount = parseFloat(match[1].replace(",", "."));
    if (amount > 10 && amount < 100000) {
      prices.push(amount);
    }
  }
  if (prices.length > 0) {
    price = Math.max(...prices).toFixed(2);
  }

  // Extract date
  let date = null;
  const datePatterns = [
    /(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/,
    /(\d{1,2})[-\/](\d{1,2})[-\/](\d{2})/,
    /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]?\s+(\d{1,2})(?:\s|,)*(\d{4})?/i,
  ];

  for (const pattern of datePatterns) {
    const dateMatch = text.match(pattern);
    if (dateMatch) {
      try {
        let year, month, day;
        if (/\d{1,2}[-\/]\d{1,2}[-\/]/.test(dateMatch[0])) {
          month = parseInt(dateMatch[1]);
          day = parseInt(dateMatch[2]);
          year = parseInt(dateMatch[3]);
          if (year < 100) year += 2000;
        } else {
          const monthNames = [
            "Jan",
            "Feb",
            "Mar",
            "Apr",
            "May",
            "Jun",
            "Jul",
            "Aug",
            "Sep",
            "Oct",
            "Nov",
            "Dec",
          ];
          month = monthNames.findIndex((m) => dateMatch[1].toLowerCase().startsWith(m.toLowerCase())) + 1;
          day = parseInt(dateMatch[2]);
          year = dateMatch[3] ? parseInt(dateMatch[3]) : new Date().getFullYear();
        }
        const dateObj = new Date(year, month - 1, day);
        const formattedDate = dateObj.toISOString().split("T")[0];
        date = formattedDate;
        break;
      } catch (e) {
        console.error("Date parsing error:", e);
      }
    }
  }

  // Extract item name (look for product keywords or longest meaningful line)
  let itemName = null;
  let category = "Electronics";

  const categoryMap = {
    Electronics: [
      "laptop",
      "phone",
      "camera",
      "monitor",
      "keyboard",
      "mouse",
      "headphone",
      "speaker",
      "tablet",
      "ipad",
      "iphone",
      "mac",
      "dell",
      "hp",
      "lenovo",
      "sony",
      "samsung",
      "lg",
      "canon",
      "nikon",
      "gopro",
      "watch",
      "air pod",
      "smartwatch",
      "charger",
      "cable",
      "router",
      "printer",
    ],
    "Home Appliances": [
      "refrigerator",
      "fridge",
      "washing machine",
      "dryer",
      "oven",
      "microwave",
      "dishwasher",
      "air conditioner",
      "ac unit",
      "heater",
      "cooler",
      "blender",
      "mixer",
      "coffee maker",
      "vacuum",
      "fan",
    ],
    "Kitchen": [
      "knife",
      "plate",
      "glass",
      "bowl",
      "spoon",
      "fork",
      "pan",
      "pot",
      "kettle",
      "toaster",
      "grinder",
    ],
    Furniture: [
      "sofa",
      "chair",
      "table",
      "desk",
      "bed",
      "shelf",
      "cabinet",
      "wardrobe",
      "couch",
      "bookcase",
    ],
  };

  for (const [cat, keywords] of Object.entries(categoryMap)) {
    for (const keyword of keywords) {
      for (const line of lines) {
        if (line.toLowerCase().includes(keyword)) {
          category = cat;
          itemName = line.replace(/[0-9$,.]/g, "").trim();
          if (itemName.length > 3 && itemName.length < 100) {
            return { itemName, price, date, category };
          }
        }
      }
    }
  }

  // If no keyword match, look for longest meaningful line (excluding totals/subtotals)
  const skipWords = ["total", "subtotal", "tax", "discount", "cash", "credit", "card", "price", "item"];
  for (const line of lines.sort((a, b) => b.length - a.length)) {
    const cleanLine = line.replace(/[0-9$,.]/g, "").trim();
    if (
      cleanLine.length > 5 &&
      cleanLine.length < 100 &&
      !skipWords.some((word) => cleanLine.toLowerCase().includes(word))
    ) {
      itemName = cleanLine;
      break;
    }
  }

  return { itemName, price, date, category };
}

function loadItems() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Failed to parse saved items, resetting storage:", error);
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function saveItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function parseDate(dateString) {
  return new Date(dateString + "T00:00:00");
}

function formatDate(date) {
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatCurrency(value, currency = "USD") {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatTotalValue(items) {
  const totals = items.reduce((acc, item) => {
    const currency = item.currency || "USD";
    acc[currency] = (acc[currency] || 0) + Number(item.price || 0);
    return acc;
  }, {});

  return Object.entries(totals)
    .map(([currency, amount]) => `${formatCurrency(amount, currency)} ${currency}`)
    .join(" • ");
}

function addMonths(date, months) {
  const result = new Date(date.getTime());
  result.setMonth(result.getMonth() + months);
  return result;
}

function getDaysBetween(startValue, endValue) {
  const start = new Date(startValue.getTime());
  const end = new Date(endValue.getTime());
  const msPerDay = 1000 * 60 * 60 * 24;
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end - start) / msPerDay);
}

function getWarrantyInfo(item) {
  const purchaseDate = parseDate(item.purchaseDate);
  const expiryDate = addMonths(purchaseDate, Number(item.warrantyMonths));
  const today = new Date();
  const totalDays = Math.max(1, getDaysBetween(purchaseDate, expiryDate));
  const daysLeft = getDaysBetween(today, expiryDate);
  const percentRemaining = Math.max(0, Math.min(100, (daysLeft / totalDays) * 100));
  const percentUsed = Math.max(0, Math.min(100, 100 - percentRemaining));

  let statusLabel = `Active (${daysLeft} days left)`;
  let statusVariant = "active";

  if (daysLeft < 0) {
    statusLabel = "Expired";
    statusVariant = "expired";
  } else if (daysLeft < 30) {
    statusLabel = `Expiring in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
    statusVariant = "soon";
  }

  return {
    purchaseDate,
    expiryDate,
    totalDays,
    daysLeft,
    percentUsed,
    percentRemaining,
    statusLabel,
    statusVariant,
  };
}

function buildProgressBar(percent) {
  const track = document.createElement("div");
  track.className = "progress-track";
  const fill = document.createElement("div");
  fill.className = "progress-fill";
  fill.style.width = `${percent}%`;
  if (percent >= 60) {
    fill.classList.add("green");
  } else if (percent >= 30) {
    fill.classList.add("yellow");
  } else {
    fill.classList.add("red");
  }
  track.appendChild(fill);
  return track;
}

function getReceiptCell(item) {
  if (item.receiptImage) {
    return `<div class="receipt-cell">
      <a href="${item.receiptImage}" target="_blank" rel="noreferrer">View</a>
      <span class="receipt-note">(image)</span>
    </div>`;
  }
  if (item.receiptLink) {
    return `<a href="${item.receiptLink}" target="_blank" rel="noreferrer">Receipt</a>`;
  }
  return "—";
}

function filterItems(items) {
  const query = searchInput.value.trim().toLowerCase();
  const filter = filterSelect.value;
  return items.filter((item) => {
    const matchesSearch = [item.name, item.category, item.receiptLink].some((value) =>
      String(value || "").toLowerCase().includes(query)
    );

    const info = getWarrantyInfo(item);
    const matchesFilter =
      filter === "all" ||
      (filter === "expiring" && info.daysLeft >= 0 && info.daysLeft < 30) ||
      (filter !== "all" && filter !== "expiring" && item.category.toLowerCase() === filter.toLowerCase());

    return matchesSearch && matchesFilter;
  });
}

function renderFilterOptions(items) {
  const categories = Array.from(
    new Set(items.map((item) => item.category.trim()).filter(Boolean))
  ).sort();
  const currentValue = filterSelect.value;

  filterSelect.innerHTML = `
    <option value="all">All items</option>
    <option value="expiring">Expiring soon</option>
  `;

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    filterSelect.appendChild(option);
  });

  if (["all", "expiring", ...categories].includes(currentValue)) {
    filterSelect.value = currentValue;
  }
}

function renderItems() {
  const items = loadItems();
  renderFilterOptions(items);
  const filteredItems = filterItems(items);
  itemList.innerHTML = "";

  if (!filteredItems.length) {
    const noRows = document.createElement("tr");
    noRows.innerHTML = `<td colspan="10" style="padding: 24px; text-align: center; color: #64748b;">No matching items. Add one or adjust the search and filters.</td>`;
    itemList.appendChild(noRows);
  } else {
    filteredItems.forEach((item, index) => {
      const { purchaseDate, expiryDate, statusLabel, statusVariant, percentUsed } = getWarrantyInfo(item);
      const row = document.createElement("tr");
      if (statusVariant === "soon") row.classList.add("highlight");
      if (statusVariant === "expired") row.classList.add("expired");

      row.innerHTML = `
        <td>${item.name}</td>
        <td>${item.category}</td>
        <td>${formatDate(purchaseDate)}</td>
        <td>${item.warrantyMonths} month${item.warrantyMonths === 1 ? "" : "s"}</td>
        <td>${formatDate(expiryDate)}</td>
        <td class="progress-cell"></td>
        <td>${formatCurrency(Number(item.price) || 0, item.currency || "USD")}</td>
        <td>${getReceiptCell(item)}</td>
        <td><span class="status-dot ${statusVariant}">${statusLabel}</span></td>
        <td><button type="button" data-index="${item.id}" class="remove-button">Remove</button></td>
      `;

      const progressCell = row.querySelector(".progress-cell");
      progressCell.appendChild(buildProgressBar(percentUsed));
      progressCell.innerHTML += `<div class="progress-label">${Math.round(percentUsed)}% used</div>`;
      itemList.appendChild(row);
    });
  }

  totalValueNode.textContent = formatTotalValue(items) || formatCurrency(0);
}

function handleReceiptFile(event) {
  const file = event.target.files[0];
  if (!file) {
    temporaryReceiptData = "";
    receiptPreviewRow.hidden = true;
    receiptPreview.src = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    temporaryReceiptData = reader.result;
    receiptPreview.src = temporaryReceiptData;
    receiptPreviewRow.hidden = false;
  };
  reader.readAsDataURL(file);

  // Extract text and auto-fill form
  extractReceiptData(file);
}

function resetReceiptFields() {
  temporaryReceiptData = "";
  receiptPreviewRow.hidden = true;
  receiptPreview.src = "";
  receiptFileInput.value = "";
}

function addItem(event) {
  event.preventDefault();

  try {
    const nameInput = document.getElementById("item-name");
    const categoryInput = document.getElementById("item-category");
    const dateInput = document.getElementById("purchase-date");
    const warrantyInput = document.getElementById("warranty-months");
    const priceInput = document.getElementById("item-price");
    const receiptLinkInput = document.getElementById("receipt-link");

    if (!categoryInput.value.trim()) {
      categoryInput.value = "Uncategorized";
    }
    if (!dateInput.value) {
      const today = new Date();
      dateInput.value = today.toISOString().split("T")[0];
    }

    const priceValue = Number(priceInput.value);
    const newItem = {
      id: Date.now(),
      name: nameInput.value.trim(),
      category: categoryInput.value.trim() || "Uncategorized",
      purchaseDate: dateInput.value,
      warrantyMonths: Number(warrantyInput.value),
      price: Number.isFinite(priceValue) && priceValue >= 0 ? priceValue.toFixed(2) : "0.00",
      currency: currencyInput.value,
      receiptLink: receiptLinkInput.value.trim(),
      receiptImage: temporaryReceiptData || "",
    };

    if (!newItem.name) {
      formError.textContent = "Please enter an item name.";
      formError.hidden = false;
      return;
    }
    if (!newItem.purchaseDate) {
      formError.textContent = "Please select a purchase date.";
      formError.hidden = false;
      return;
    }
    if (!newItem.warrantyMonths || newItem.warrantyMonths <= 0) {
      formError.textContent = "Please enter a valid warranty period.";
      formError.hidden = false;
      return;
    }
    if (!priceInput.value || !Number.isFinite(priceValue) || priceValue < 0) {
      formError.textContent = "Please enter a valid price.";
      formError.hidden = false;
      return;
    }

    formError.hidden = true;
    formError.textContent = "";

    const items = loadItems();
    items.push(newItem);
    saveItems(items);
    renderItems();

    form.reset();
    warrantyInput.value = 12;
    priceInput.value = "";
    resetReceiptFields();
    nameInput.focus();
  } catch (error) {
    console.error("Add item failure:", error);
    formError.textContent = "Unexpected error while adding item. Check console for details.";
    formError.hidden = false;
  }
}

function removeItem(itemId) {
  const items = loadItems().filter((item) => item.id !== itemId);
  saveItems(items);
  renderItems();
}

function clearAllItems() {
  if (!confirm("Remove all saved items?")) {
    return;
  }
  localStorage.removeItem(STORAGE_KEY);
  renderItems();
}

function removeExpiredItems() {
  const items = loadItems();
  const expiredItems = items.filter((item) => getWarrantyInfo(item).daysLeft < 0);
  if (!expiredItems.length) {
    alert("No expired items to remove.");
    return;
  }
  if (!confirm(`Remove ${expiredItems.length} expired item${expiredItems.length === 1 ? "" : "s"}?`)) {
    return;
  }
  const remainingItems = items.filter((item) => getWarrantyInfo(item).daysLeft >= 0);
  saveItems(remainingItems);
  renderItems();
}

function escapeCsv(value) {
  const escaped = String(value || "").replace(/"/g, '""');
  return `"${escaped}"`;
}

function downloadCSV() {
  const items = loadItems();
  if (!items.length) {
    alert("No items available to export.");
    return;
  }

  const lines = [
    [
      "Name",
      "Category",
      "Purchase Date",
      "Warranty Months",
      "Expiry Date",
      "Days Left",
      "Price",
      "Currency",
      "Receipt Link",
      "Has Image"
    ].join(","),
  ];

  items.forEach((item) => {
    const info = getWarrantyInfo(item);
    lines.push(
      [
        escapeCsv(item.name),
        escapeCsv(item.category),
        escapeCsv(item.purchaseDate),
        escapeCsv(item.warrantyMonths),
        escapeCsv(formatDate(info.expiryDate)),
        escapeCsv(info.daysLeft),
        escapeCsv(formatCurrency(Number(item.price || 0), item.currency || "USD")),
        escapeCsv(item.currency || "USD"),
        escapeCsv(item.receiptLink),
        escapeCsv(Boolean(item.receiptImage) ? "Yes" : "No"),
      ].join(",")
    );
  });

  const csv = lines.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "home-inventory-backup.csv";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function loadSampleData() {
  if (!confirm("Load sample test data? (This will not delete existing items)")) {
    return;
  }

  const today = new Date();
  const monthAgo = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
  const threeMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate());
  const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate());

  const formatDateForInput = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const sampleItems = [
    {
      id: Date.now() + 1,
      name: "MacBook Pro 16",
      category: "Electronics",
      purchaseDate: formatDateForInput(monthAgo),
      warrantyMonths: 24,
      price: "1299.99",
      currency: "USD",
      receiptLink: "",
      receiptImage: "",
    },
    {
      id: Date.now() + 2,
      name: "Samsung Refrigerator 600L",
      category: "Kitchen Appliances",
      purchaseDate: formatDateForInput(threeMonthsAgo),
      warrantyMonths: 36,
      price: "899.50",
      currency: "USD",
      receiptLink: "",
      receiptImage: "",
    },
    {
      id: Date.now() + 3,
      name: "Sony WH-1000XM5 Headphones",
      category: "Electronics",
      purchaseDate: formatDateForInput(sixMonthsAgo),
      warrantyMonths: 12,
      price: "399.99",
      currency: "USD",
      receiptLink: "",
      receiptImage: "",
    },
    {
      id: Date.now() + 4,
      name: "iPhone 15 Pro",
      category: "Electronics",
      purchaseDate: formatDateForInput(new Date(today.getFullYear(), today.getMonth() - 11, today.getDate())),
      warrantyMonths: 12,
      price: "1099.00",
      currency: "USD",
      receiptLink: "https://www.apple.com/",
      receiptImage: "",
    },
    {
      id: Date.now() + 5,
      name: "IKEA Sofa Set",
      category: "Furniture",
      purchaseDate: formatDateForInput(new Date(today.getFullYear() - 1, today.getMonth() - 6, today.getDate())),
      warrantyMonths: 60,
      price: "599.99",
      currency: "USD",
      receiptLink: "",
      receiptImage: "",
    },
    {
      id: Date.now() + 6,
      name: "Dyson Air Purifier",
      category: "Home & Appliances",
      purchaseDate: formatDateForInput(new Date(today.getFullYear(), today.getMonth() - 2, today.getDate())),
      warrantyMonths: 24,
      price: "549.99",
      currency: "USD",
      receiptLink: "",
      receiptImage: "",
    },
  ];

  const items = loadItems();
  items.push(...sampleItems);
  saveItems(items);
  renderItems();
}

itemList.addEventListener("click", (event) => {
  const button = event.target.closest(".remove-button");
  if (!button) return;
  const itemId = Number(button.dataset.index);
  removeItem(itemId);
});

receiptFileInput.addEventListener("change", handleReceiptFile);
searchInput.addEventListener("input", renderItems);
filterSelect.addEventListener("change", renderItems);
sampleDataButton.addEventListener("click", loadSampleData);
backupButton.addEventListener("click", downloadCSV);
removeExpiredButton.addEventListener("click", removeExpiredItems);
clearButton.addEventListener("click", clearAllItems);
form.addEventListener("submit", addItem);
renderItems();
