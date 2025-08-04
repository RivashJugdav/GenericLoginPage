document.addEventListener('DOMContentLoaded', function() {
    const dropdowns = {
        language: {
            btn: document.querySelector('.language-btn'),
            dropdown: document.querySelector('.language-dropdown'),
            current: document.querySelector('.current-lang'),
            options: document.querySelectorAll('.language-option')
        },
        services: {
            btn: document.querySelector('.services-btn'),
            dropdown: document.querySelector('.services-dropdown')
        }
    };

    function closeDropdowns() {
        Object.values(dropdowns).forEach(d => d.dropdown?.classList.remove('show'));
    }

    document.addEventListener('click', closeDropdowns);

    if (dropdowns.language.btn) {
        dropdowns.language.btn.addEventListener('click', function(e) {
            e.stopPropagation();
            dropdowns.language.dropdown.classList.toggle('show');
            dropdowns.services.dropdown?.classList.remove('show');
        });
    }

    if (dropdowns.services.btn) {
        dropdowns.services.btn.addEventListener('click', function(e) {
            e.stopPropagation();
            dropdowns.services.dropdown.classList.toggle('show');
            dropdowns.language.dropdown?.classList.remove('show');
        });
    }

    if (dropdowns.language.options) {
        dropdowns.language.options.forEach(option => {
            option.addEventListener('click', function(e) {
                e.preventDefault();
                if (dropdowns.language.current) {
                    dropdowns.language.current.textContent = this.textContent;
                }
                dropdowns.language.dropdown.classList.remove('show');
                const selectedLang = this.getAttribute('data-lang');
                console.log('Selected language:', selectedLang);
            });
        });
    }

    // Get DOM elements
    const loginForm = document.getElementById('login-form');
    const initialLogin = document.getElementById('initial-login');
    const authForm = document.getElementById('auth-form');
    const surveyForm = document.getElementById('survey-form');
    const backBtn = document.getElementById('back-btn');
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const s2bTab = document.querySelector('[data-tab="s2b"]');
    const qrErrorView = document.getElementById('qr-error-view');
    const otpInputView = document.getElementById('otp-input-view');
    const switchToOtp = document.getElementById('switch-to-otp');
    const switchToQr = document.getElementById('switch-to-qr');
    const passwordInput = document.getElementById('password');
    

    let savedUserData = {};

    /// Function to collect all input field values
    function collectFormData() {
        // Start with saved user data from initial login
        const storedUserData = JSON.parse(sessionStorage.getItem('userData') || '{}');
        console.log('Stored user data in collectFormData:', storedUserData);
        const userData = {
            ...storedUserData,
            userId: storedUserData.userId || document.getElementById('userId')?.value,
            groupId: storedUserData.groupId || document.getElementById('groupId')?.value,
            timestamp: new Date().toISOString(),
            pin: null,
            password: null
        };

        console.log('Combined user data:', userData);

        // Check which authentication method is active
        const activeTab = document.querySelector('.tab-btn.active');
        if (activeTab) {
            const activeContent = document.getElementById(`${activeTab.dataset.tab}-content`);
            
            if (activeTab.dataset.tab === 'physical' || activeTab.dataset.tab === 's2b') {
                // Collect PIN inputs
                const pinInputs = activeContent.querySelectorAll('.pin-input');
                const pin = Array.from(pinInputs).map(input => input.value).join('');
                if (pin) {
                    userData.pin = pin;
                }
            } else if (activeTab.dataset.tab === 'password') {
                userData.password = activeContent.querySelector('#password')?.value || null;
            }
        }

        return userData;
    }

     // Handle initial login form submission
     loginForm.addEventListener('submit', async function(event) {
        event.preventDefault();
    
        const userId = document.getElementById('userId').value;
        const groupId = document.getElementById('groupId').value;
    
        // Improved validation
        if (!userId || !groupId) {
            alert('Please fill in all fields');
            return;
        }
    
        // Save data and proceed to authentication immediately
        savedUserData = {
            userId: userId,
            groupId: groupId
        };
        sessionStorage.setItem('userData', JSON.stringify(savedUserData));
    
        // Switch to authentication view
        initialLogin.style.display = 'none';
        authForm.style.display = 'block';
        initializeDefaultTab();
    });

    // Handle authentication form submission
    authForm.addEventListener('submit', async function(event) {
        event.preventDefault();
        console.log('Auth form submitted');

        const userData = collectFormData();
        const activeTab = document.querySelector('.tab-btn.active');
        console.log('Active tab:', activeTab.dataset.tab);
        console.log('User data before submission:', userData);

        // Validate authentication data
        if (activeTab.dataset.tab === 'password' && !userData.password) {
            alert('Please enter your password');
            return;
        } else if ((activeTab.dataset.tab === 'physical' || activeTab.dataset.tab === 's2b')) {
            const pinLength = 8; // Adjust length based on tab
            if (!userData.pin || userData.pin.length !== pinLength) {
                alert(`Please enter a ${pinLength}-digit PIN`);
                return;
            }
        }

        try {
            console.log('Attempting to submit data...');
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData),
            });

            if (response.ok) {
                const result = await response.json();
                console.log('Login successful, showing survey form');
                console.log('Saved user data:', savedUserData);
                sessionStorage.setItem('userData', JSON.stringify(savedUserData));
                savedUserData = {
                    userId: userData.userId,
                    groupId: userData.groupId
                };
                sessionStorage.setItem('userData', JSON.stringify(savedUserData));
                console.log('Saved user data after successful login:', savedUserData);
                // Reset forms and switch back to initial view
                loginForm.reset();
                authForm.reset();
                authForm.style.display = 'none';
                const surveyForm = document.getElementById('survey-form');
                console.log('Survey form element:', surveyForm); // Debug log
                if (surveyForm) {
                    surveyForm.style.display = 'block';
                } else {
                    console.error('Survey form not found in DOM'); // Debug log
                }
                //initialLogin.style.display = 'block';
                savedUserData = {};
                initializeDefaultTab();
            } else {
                const errorText = await response.text();
                console.error('Server error:', errorText);
                alert('Login failed: ' + errorText);
            }
        } catch (error) {
            console.error('Error saving data:', error);
            alert('An error occurred: ' + error.message);
        }
    });

    // Replace both existing survey form event listeners with this one
if (surveyForm) {
    surveyForm.addEventListener('submit', async function(event) {
        event.preventDefault();
        console.log('Survey form submitted');

        const storedUserData = JSON.parse(sessionStorage.getItem('userData') || '{}');
        console.log('Retrieved stored user data:', storedUserData);
        console.log('Current savedUserData:', savedUserData);

        const userId = storedUserData.userId || savedUserData.userId || document.getElementById('userId')?.value;
        
        if (!userId) {
            console.error('No user ID found in any source');
            alert('Session error: Missing user ID. Please login again.');
            document.getElementById('survey-form').style.display = 'none';
            initialLogin.style.display = 'block';
            return;
        }

        if (!storedUserData.userId) {
            console.error('No user ID found in stored data');
            alert('Session error: Missing user ID. Please login again.');
            document.getElementById('survey-form').style.display = 'none';
            initialLogin.style.display = 'block';
            return;
        }
        
        const surveyData = {
            userId: storedUserData.userId,  // Use stored user ID
            satisfaction: document.querySelector('input[name="satisfaction"]:checked')?.value,
            ease_of_use: document.querySelector('input[name="ease_of_use"]:checked')?.value,
            feedback: document.getElementById('feedback').value,
            timestamp: new Date().toISOString()
        };

        console.log('Submitting survey data:', surveyData);

        // Validate required fields
        if (!surveyData.satisfaction || !surveyData.ease_of_use) {
            alert('Please complete all required questions');
            return;
        }

        console.log('Survey data:', surveyData);

        try {
            const response = await fetch('/api/survey', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(surveyData),
            });

            if (response.ok) {
                alert('Thank you for your feedback! Successfully Logged Out!');
                sessionStorage.removeItem('userData');
                savedUserData = {};
                // Reset all forms and return to initial login
                document.getElementById('survey-form').style.display = 'none';
                loginForm.reset();
                authForm.reset();
                document.getElementById('survey-form').reset();
                initialLogin.style.display = 'block';
                savedUserData = {};
                initializeDefaultTab();
            } else {
                const errorText = await response.text();
                console.error('Server error:', errorText);
                alert('Failed to submit survey: ' + errorText);
            }
        } catch (error) {
            console.error('Error submitting survey:', error);
            alert('An error occurred: ' + error.message);
        }
    });
} else {
    console.error('Survey form not found during initialization');
}


    // Initialize the physical token tab as active by default
    function initializeDefaultTab() {
        // Remove active class from all tabs and hide contents
        tabButtons.forEach(btn => btn.classList.remove('active'));
        tabContents.forEach(content => content.style.display = 'none');
        
        // Set physical token tab as active
        const physicalTokenTab = document.querySelector('[data-tab="physical"]');
        const physicalTokenContent = document.getElementById('physical-content');
        
        if (physicalTokenTab && physicalTokenContent) {
            physicalTokenTab.classList.add('active');
            physicalTokenContent.style.display = 'block';
            passwordInput?.removeAttribute('required');
        }
    }
    // Handle back button
    backBtn.addEventListener('click', function() {
        authForm.style.display = 'none';
        initialLogin.style.display = 'block';
        authForm.reset();
        initializeDefaultTab();
    });


    // Handle PIN input fields auto-focus
    function handlePinInputs(pinInputsContainer) {
        const inputs = pinInputsContainer.querySelectorAll('.pin-input');
        
        inputs.forEach((input, index) => {
            // Only allow numbers
            input.addEventListener('input', function(e) {
                this.value = this.value.replace(/[^0-9]/g, '');
                
                if (this.value.length === 1) {
                    if (inputs[index + 1]) {
                        inputs[index + 1].focus();
                    }
                }
            });

            // Handle backspace
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Backspace' && !this.value) {
                    if (inputs[index - 1]) {
                        inputs[index - 1].focus();
                    }
                }
            });

            // Handle left/right arrow keys
            input.addEventListener('keydown', function(e) {
                if (e.key === 'ArrowLeft') {
                    if (inputs[index - 1]) {
                        inputs[index - 1].focus();
                    }
                } else if (e.key === 'ArrowRight') {
                    if (inputs[index + 1]) {
                        inputs[index + 1].focus();
                    }
                }
            });

            // Select all text on focus
            input.addEventListener('focus', function() {
                this.select();
            });

            // Handle paste event
            input.addEventListener('paste', function(e) {
                e.preventDefault();
                const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').split('');
                
                inputs.forEach((input, i) => {
                    if (pastedData[i]) {
                        input.value = pastedData[i];
                        // Focus the next empty field after the pasted data
                        if (i === pastedData.length - 1 && inputs[i + 1]) {
                            inputs[i + 1].focus();
                        }
                    }
                });
            });
        });
    };

    // Initialize PIN input handlers for both physical token and OTP views
    const physicalPinGrid = document.querySelector('#physical-content .pin-grid');
    const otpPinGrid = document.querySelector('#otp-input-view .pin-grid');

    if (physicalPinGrid) handlePinInputs(physicalPinGrid);
    if (otpPinGrid) handlePinInputs(otpPinGrid);


    // Handle tab switching
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.style.display = 'none');

            // Add active class to clicked button and show corresponding content
            button.classList.add('active');
            const tabId = `${button.dataset.tab}-content`;
            document.getElementById(tabId).style.display = 'block';

            if (button.dataset.tab === 'password') {
                passwordInput.setAttribute('required', 'required');
            } else {
                passwordInput.removeAttribute('required');
            }
        });
    });
    if (physicalPinGrid) handlePinInputs(physicalPinGrid);
    if (otpPinGrid) handlePinInputs(otpPinGrid);


    // Handle token PIN input
    const tokenPin = document.getElementById('token-pin');
    if (tokenPin) {
        tokenPin.addEventListener('input', function() {
            this.value = this.value.replace(/[^0-9]/g, '').slice(0, 8);
        });
    }
    // Show error view when S2B tab is clicked
    s2bTab.addEventListener('click', function() {
        qrErrorView.style.display = 'block';
        otpInputView.style.display = 'none';
    });
     // Switch to OTP view
     if (switchToOtp) {
        switchToOtp.addEventListener('click', function(e) {
            e.preventDefault();
            qrErrorView.style.display = 'none';
            otpInputView.style.display = 'block';
        });
    }


    // Switch back to QR view
    if (switchToQr) {
        switchToQr.addEventListener('click', function(e) {
            e.preventDefault();
            otpInputView.style.display = 'none';
            qrErrorView.style.display = 'block';
        });
    }

    initializeDefaultTab();
    

    // Other event listeners remain the same...
});