const mp = new MercadoPago('APP_USR-41faf100-54c5-4af8-9b0f-94f7a51c9521', {
    locale: 'pt-BR'
});

const bricksBuilder = mp.bricks();

const renderCardPaymentBrick = async (bricksBuilder) => {
    const settings = {
        initialization: {
            amount: 5.00,
            preferenceId: "<PREFERENCE_ID>", // Not strictly needed for basic Card Brick if not using preference
        },
        callbacks: {
            onReady: () => {
                // Brick ready
            },
            onSubmit: ({ selectedPaymentMethod, formData }) => {
                const token = localStorage.getItem('authToken');
                return new Promise((resolve, reject) => {
                    fetch("/api/pay", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify(formData)
                    })
                    .then((response) => response.json())
                    .then((response) => {
                        if (response.status === 'approved') {
                            document.getElementById('payment-success').classList.remove('hidden');
                            document.getElementById('paymentBrick_container').classList.add('hidden');
                            setTimeout(() => {
                                window.location.href = '/dashboard';
                            }, 3000);
                            resolve();
                        } else {
                            document.getElementById('payment-error').classList.remove('hidden');
                            reject();
                        }
                    })
                    .catch((error) => {
                        console.error(error);
                        document.getElementById('payment-error').classList.remove('hidden');
                        reject();
                    });
                });
            },
            onError: (error) => {
                console.error(error);
            },
        },
    };
    window.cardPaymentBrickController = await bricksBuilder.create('cardPayment', 'paymentBrick_container', settings);
};

document.addEventListener("DOMContentLoaded", () => {
    renderCardPaymentBrick(bricksBuilder);
});